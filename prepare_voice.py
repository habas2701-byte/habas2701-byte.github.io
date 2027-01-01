"""Reproduce the offline speech assets from two hash-pinned upstream releases.
Supply local paths to vosk-browser-0.0.8.tgz and vosk-model-small-en-us-0.15.zip.
No networking, downloaded scripts or package installers at build time.
"""
import base64, hashlib, json, re, sys, tarfile, zipfile, struct
from pathlib import Path
root = Path(__file__).resolve().parent
out = root / 'dist' / 'voice'
out.mkdir(parents=True,exist_ok=True)
sha = lambda b:hashlib.sha256(b).hexdigest()
bundle,model = map(Path,sys.argv[1:])
assert sha(bundle.read_bytes()) == 'fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4'
assert sha(model.read_bytes()) == '30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498'
with tarfile.open(bundle) as tgz:
    js = tgz.extractfile('package/dist/vosk.js').read().decode()
worker = base64.b64decode(js.split("var WorkerFactory = createBase64WorkerFactory('")[1].split("'")[0]).decode()
# Retain the Emscripten bindings only. Auron provides its own capture,
# file loader and worker protocol. No XHR, generated code or URL-based loading.
src = worker[worker.index('var LoadVosk = (function()'):worker.index('module.exports = LoadVosk;')]
wasm = base64.b64decode(src.split('wasmBinaryFile="data:application/octet-stream;base64,')[1].split('"')[0])
assert wasm.startswith(b'\0asm')
def cut(start,end,alternative=''):
    global src
    assert src.count(start)==1
    a = src.index(start)
    b = src.index(end,a+len(start))
    src = src[:a]+alternative+src[b:]
cut('var read_,readAsync,readBinary;', 'var out=Module', 'var read_,readAsync,readBinary;')
cut('var wasmBinaryFile;', 'function createWasm()', 'function getBinaryPromise(){return Promise.resolve(wasmBinary)}')
cut('function instantiateAsync()', 'if(Module["instantiateWasm"])', 'function instantiateAsync(){return instantiateArrayBuffer(receiveInstantiationResult)}')
cut('function createNamedFunction(name,body)', 'var emval_free_list=', 'function createNamedFunction(name,body){return function(){return body.apply(this,arguments)}}')
# Emscripten's older embind stubs compile their invokers at run time. Use
# ordinary closures for the same argument conversion and lifetime rules so
# the app can retain its CSP prohibition on evaluating JavaScript strings.
cut('function new_(constructor,argumentList)', 'function runDestructors(')
cut('function craftInvokerFunction(', 'function heap32VectorToArray(', '''
function craftInvokerFunction(name,types,cls,invoke,fn){
  const method=types[1]!==null&&cls!==null;
  const args=types.slice(method?1:2);
  const stack=args.some(t=>t.destructorFunction===undefined);
  return function(...values){
    if(values.length!==types.length-2)throwBindingError("Wrong arguments for "+name);
    if(method)values.unshift(this);
    const cleanup=stack?[]:null;
    const wired=args.map((t,i)=>t.toWireType(cleanup,values[i]));
    const result=invoke(fn,...wired);
    if(stack)runDestructors(cleanup);
    else args.forEach((t,i)=>{if(t.destructorFunction)t.destructorFunction(wired[i]);});
    if(types[0].name!=="void")return types[0].fromWireType(result);
  };
}
''')
cut('function __emval_get_method_caller(', 'function __emval_incref(', '''
function __emval_get_method_caller(n,path){
  const [ret,...types]=__emval_lookupTypes(n,path);
  return __emval_addMethodCaller(function(handle,name,destructors,pointer){
    const args=types.map(t=>{
      const value=t.readValueFromPointer(pointer);
      pointer+=t.argPackAdvance;return value;
    });
    const result=handle[name](...args);
    types.forEach((t,i)=>{if(t.deleteObject)t.deleteObject(args[i]);});
    if(!ret.isVoid)return ret.toWireType(destructors,result);
  });
}
''')
cut('forceLoadFile:function(obj)', 'createPreloadedFile:function', 'forceLoadFile:function(){return true},')
cut('run();(function(){function log(message,level)', 'return LoadVosk.ready','run();\n')
assert not re.search(r'fetch\(|XMLHttpRequest|new Function\(|\beval\(|importScripts\(',src)
(root/'speech-runtime.js').write_text('/* Modified Vosk Browser 0.0.8 / Kaldi, Apache 2.0. See VOICE-NOTICES.txt and prepare_voice.py. */\n'+'\n'.join(l.rstrip().expandtabs(4) for l in src.strip().splitlines())+'\n')
def pack(data):
    chunks=[]
    for i in range(0,len(data),6*1024*1024):
        chunk=data[i:i+6*1024*1024]
        digest=sha(chunk)
        (out/(digest[:24]+'.bin')).write_bytes(chunk)
        chunks.append([digest,len(chunk)])
    return chunks
files=[{'name':'decoder.wasm','size':len(wasm),'parts':pack(wasm)}]
# Preserve the original DEFLATE streams, adding only a deterministic gzip
# header and trailer for Safari's built-in DecompressionStream.
with zipfile.ZipFile(model) as z, model.open('rb') as raw:
    for m in z.infolist():
        if m.is_dir(): continue
        name=m.filename.split('/',1)[1]
        assert re.fullmatch(r'[A-Za-z0-9._/-]+',name) and '..' not in name
        raw.seek(m.header_offset+26)
        a,b=struct.unpack('<HH',raw.read(4))
        raw.seek(a+b,1)
        if m.compress_type==zipfile.ZIP_DEFLATED:
            data=b'\x1f\x8b\x08\x00\x00\x00\x00\x00\x00\x03'+raw.read(m.compress_size)+struct.pack('<II',m.CRC,m.file_size)
        else:
            assert m.compress_type==zipfile.ZIP_STORED
            import gzip
            data=gzip.compress(z.read(m),mtime=0)
        files.append({'name':name,'size':m.file_size,'parts':pack(data)})
(root/'voice-pack.json').write_text(json.dumps(files,indent=2)+'\n')
print(len(files),'files,',sum(n for f in files for _,n in f['parts']),'bytes')
