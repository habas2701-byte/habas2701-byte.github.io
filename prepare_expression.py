"""Build the optional Auron English voice from verified, Apache-licensed Kokoro assets.
Run with the directory holding model_quantized.onnx, tokenizer.json and bm_*.bin.
All style inputs come from the public voice pack. No recorded speech is needed.
"""
from pathlib import Path
import gzip, hashlib, json, sys
import numpy as np
import onnx
from onnx import helper as h, TensorProto as T, numpy_helper as nh

HERE = Path(__file__).resolve().parent
ORIGINAL = {
    'model_quantized.onnx': 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
    'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
    'bm_george.bin': 'c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc',
    'bm_daniel.bin': '6b3194bbceffb746733cbc22c8f593dd44e401a71d53895a2dca891bc595a1e8',
    'bm_lewis.bin': 'b8f671cef828c30e66fdf0b0756a76bba58f6bb3398cbbf27058642acbcedb97',
}

def checked(folder, name):
    raw = (folder/name).read_bytes()
    if hashlib.sha256(raw).hexdigest() != ORIGINAL[name]:
        raise ValueError(f'Unexpected file {name}')
    return raw

def direct(model):
    """Offer phone-level tempo and pitch accents before the vocoder.
    Reuse the model's own predicted alignment. Each duration step has
    two pitch frames. Smooth the contours across phoneme boundaries.
    """
    g = model.graph
    assert g.input[-1].name == 'speed'
    g.input[-1].type.tensor_type.shape.dim[0].dim_param = 'sequence_length'
    g.input.append(h.make_tensor_value_info('accent', T.FLOAT, [1, 'sequence_length']))
    alignment = '/encoder/Cast_4_output_0'
    hz = '/encoder/F0_proj/Conv_output_0'
    idx = next(i for i, n in enumerate(g.node) if n.name == '/encoder/Squeeze')
    assert g.node[idx].input[0] == hz
    g.node[idx].input[0] = 'intonation'
    for name, val in [('accent_scales', np.array([1.,1.,2.],'<f4')),
                      ('accent_axis', np.array([0],'<i8'))]:
        g.initializer.append(nh.from_array(val, name))
    nodes = [
        h.make_node('MatMul', ['accent',alignment], ['timed']),
        h.make_node('Unsqueeze', ['timed','accent_axis'], ['expanded']),
        h.make_node('Resize', ['expanded','','accent_scales'], ['frames'], mode='linear', coordinate_transformation_mode='half_pixel'),
        h.make_node('AveragePool', ['frames'], ['smooth'], kernel_shape=[7], pads=[3,3], strides=[1]),
        h.make_node('Mul', [hz,'smooth'], ['intonation']),
    ]
    for n in reversed(nodes):
        n.name = 'Auron/'+n.output[0]
        g.node.insert(idx, n)
    g.output.append(h.make_tensor_value_info('/encoder/Gather_output_0', T.INT64, ['sequence_length']))
    onnx.checker.check_model(model)
    return model

def pack(name, raw):
    data = gzip.compress(raw, compresslevel=5, mtime=0)
    parts = []
    step = 5 * 1024**2
    for start in range(0, len(data), step):
        body = data[start:start+step]
        digest = hashlib.sha256(body).hexdigest()
        (HERE/'dist'/'butler'/(digest[:24]+'.bin')).write_bytes(body)
        parts.append([digest,len(body)])
    return dict(name=name, size=len(raw), parts=parts)

def build(src):
    model = direct(onnx.load_from_string(checked(src, 'model_quantized.onnx')))
    vocab = json.loads(checked(src,'tokenizer.json'))['model']['vocab']
    tables = [np.frombuffer(checked(src,f'bm_{key}.bin'),'<f4').reshape(-1,256)[:240]
              for key in ('george','daniel','lewis')]
    runtime = json.loads((HERE/'butler-pack.json').read_text())[0]
    files = [runtime, pack('expression',model.SerializeToString()),
             pack('styles',np.stack(tables).tobytes())]
    (HERE/'expression-pack.json').write_text(json.dumps(dict(files=files, vocab=vocab),indent=2,ensure_ascii=False)+'\n')

if __name__ == '__main__':
    build(Path(sys.argv[1]))
