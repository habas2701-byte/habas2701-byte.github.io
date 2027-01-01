"""Produce a local speech output pack. Input checksums pin all executable assets.
Optional maintenance step with onnx 1.17 and NumPy. Ordinary builds use the packed files.
"""
from pathlib import Path
import gzip, hashlib, json, struct, sys
import numpy as np
import onnx
here=Path(__file__).resolve().parent
src=Path(sys.argv[1])
target=here/'dist'/'butler'
target.mkdir(exist_ok=True,parents=True)
ort='onnxruntime-web-1.21.0/package/dist/'
def checked(name,checksum):
    b=(src/name).read_bytes()
    if hashlib.sha256(b).hexdigest()!=checksum:raise ValueError(name)
    return b
wasm=checked(ort+'ort-wasm-simd-threaded.wasm','06b3f98e5aa2fffec1e3ac57a48bf1073828c6624e14d210750bc596c2e35d65')
factory=checked(ort+'ort-wasm-simd-threaded.mjs','e9ba2350c370278fc90108f1514fb9ce6a4051341ab977b5b0dca7eca9e78dfa').decode()
runtime=checked(ort+'ort.wasm.min.js','7158db72c0437b79292a930b88f9a0595309a711e99037ffc40fd2c5dd289f5f').decode()
phon=checked('phonemizer-1.2.1/package/dist/phonemizer.js','193481f474f7c1ea81df3195d18b45df8ef7254dbdccb3f193d60215c4897bec').decode()
# All code runs in one dedicated worker. It has no module loader, models are
# supplied as verified bytes, and inference is single threaded.
factory=factory[:factory.index('export default ortWasmThreaded;')].replace('import.meta.url','self.location.href')
factory=factory.replace('await import("module")','{}')
factory=factory.replace('(new URL("ort-wasm-simd-threaded.wasm",self.location.href)).href','"embedded.wasm"')
runtime=runtime[:runtime.index('//# sourceMappingURL')].replace('(await import(/*webpackIgnore:true*/e)).default','ortWasmThreaded')
phon='const phonemize=(()=>{'+phon[:phon.index('export{Be as list_voices,ce as phonemize}')]+'return ce;})();'
code='\n'.join(['/* Offline packaging. See /BUTLER-NOTICES.txt */',factory,runtime,phon])
assert 'import(' not in code and 'import.meta' not in code
(here/'butler-runtime.js').write_text(code+'\n')
cfg=json.loads(checked('piper-config.json','0159d481609238e47e31114496d004b86d7b49d1f95a81adfb6e5ff758d99013'))
assert cfg['audio']['sample_rate']==22050
(here/'butler-symbols.json').write_text(json.dumps(cfg['phoneme_id_map'],ensure_ascii=False,separators=(',',':'))+'\n')
model=checked('piper.onnx','41199d55776c142c151e018cf77bea80ca5f01b7b834f81cd781df5b751bf2fb')
def encode(model):
    # Store large weights as signed eight-bit blocks. Preserve protobuf layout,
    # scales, biases and small parameters. Expand once when loading into WASM.
    regions=[]
    for t in onnx.load_from_string(model).graph.initializer:
        if t.data_type!=1 or len(t.raw_data)<16384 or len(t.raw_data)%1024:continue
        index=model.index(t.raw_data)
        weights=np.frombuffer(t.raw_data,dtype='<f4').reshape(-1,256)
        scale=np.maximum(np.abs(weights).max(axis=1)/127,1e-14).astype('<f4')
        quant=np.clip(np.rint(weights/scale[:,None]),-127,127).astype(np.int8)
        regions.append((index,len(t.raw_data),scale.tobytes()+quant.tobytes()))
    payload=bytearray(struct.pack('<II',len(model),len(regions)))
    pos=0
    for index,length,encoded in sorted(regions):
        assert index>=pos
        payload+=struct.pack('<II',index-pos,length//1024)+model[pos:index]+encoded
        pos=index+length
    payload+=model[pos:]
    return payload
def pack(name,raw):
    data=gzip.compress(raw,compresslevel=7,mtime=0)
    parts=[]
    for offset in range(0,len(data),5*1024*1024):
        b=data[offset:offset+5*1024*1024]
        digest=hashlib.sha256(b).hexdigest()
        (target/(digest[:24]+'.bin')).write_bytes(b)
        parts.append([digest,len(b)])
    print(name,len(raw),len(data))
    return dict(name=name,size=len(raw),parts=parts)
files=[pack('runtime',wasm),pack('weights',encode(model))]
(here/'butler-pack.json').write_text(json.dumps(files,indent=2)+'\n')
if len(sys.argv)>2:
    # Freeze a blend of three CC BY 4.0 English corpus voices. Compute the
    # speaker-dependent constant convolutions here, not on the phone.
    src=Path(sys.argv[2])
    conf=json.loads(checked('vctk.onnx.json','8cc5a7678bf893c35cb6fde5d0812fb7e2b63e1eef54db250afd525277471f2d'))
    assert conf['phoneme_id_map']==cfg['phoneme_id_map'] and conf['audio']['sample_rate']==22050
    net=onnx.load_from_string(checked('vctk.onnx','fc3d92d266b1a6c03af2a38215e0eee430ca7fb360f641d7c3dcb17c7670c0f3'))
    graph=net.graph
    tensors={i.name:i for i in graph.initializer}
    def values(k):return onnx.numpy_helper.to_array(tensors[k])
    mix={'p243':.30,'p274':.55,'p263':.15}
    blend=sum(values('emb_g.weight')[conf['speaker_id_map'][key]]*ratio for key,ratio in mix.items())
    folded=0
    for node in list(graph.node):
        if node.name in ('/emb_g/Gather','/Unsqueeze'):
            graph.node.remove(node)
        elif node.input and node.input[0]=='/Unsqueeze_output_0':
            assert node.op_type=='Conv' and len(node.input)==3
            matrix=values(node.input[1])
            assert matrix.shape[1:]==(512,1)
            y=(matrix[:,:,0].astype(np.float64)@blend+values(node.input[2])).astype('<f4')
            graph.initializer.append(onnx.numpy_helper.from_array(y.reshape(1,-1,1),node.output[0]))
            graph.node.remove(node)
            folded+=1
    assert folded==6 and graph.input[-1].name=='sid'
    del graph.input[-1]
    needed={name for node in graph.node for name in node.input}
    for t in list(graph.initializer):
        if t.name not in needed:graph.initializer.remove(t)
    onnx.checker.check_model(net)
    body=net.SerializeToString()
    # Share the existing runtime binary across voice packs.
    newfiles=[files[0],pack('weights',encode(body))]
    (here/'steward-pack.json').write_text(json.dumps(dict(modelBytes=len(body),files=newfiles),indent=2)+'\n')
