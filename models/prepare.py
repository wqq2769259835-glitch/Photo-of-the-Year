"""Offline only. Build a browser model without bundling the text transformer."""
from pathlib import Path
import numpy as np, onnx as O, onnxruntime as ort
from tokenizers import Tokenizer
import json, hashlib
HERE=Path(__file__).resolve().parent
DST=HERE.parent/'public'/'engine'
DST.mkdir(parents=True,exist_ok=True)
def session(m):
    opts=ort.SessionOptions();opts.intra_op_num_threads=2;opts.inter_op_num_threads=1;opts.log_severity_level=3
    return ort.InferenceSession(m.SerializeToString(),sess_options=opts,providers=['CPUExecutionProvider'])
def trim(m,inputs,outputs):
    m=O.utils.Extractor(m).extract_model(inputs,outputs)
    O.checker.check_model(m)
    return m
def exported(m,p):
    b=m.SerializeToString()
    p.write_bytes(b)
    print(p.name,'bytes',len(b),hashlib.sha256(b).hexdigest()[:16])
def static_shape(t,dims):
    for d,a in zip(t.type.tensor_type.shape.dim,dims): d.dim_value=a
def build():
    full=O.load(HERE/'model.onnx')
    text=trim(full,['input_ids','attention_mask'],['text_embeds'])
    enc=session(text)
    tokenizer=Tokenizer.from_file(str(HERE/'tokenizer.json'))
    tokenizer.enable_padding(pad_id=0, pad_token='<|endoftext|>')
    groups=json.loads((HERE/'labels.json').read_text('utf-8'))
    features=[];keys=[]
    for key,variants in groups.items():
        for prompts in variants:
            tokens=tokenizer.encode_batch(prompts)
            x={'input_ids':np.array([t.ids for t in tokens],dtype=np.int64),'attention_mask':np.array([t.attention_mask for t in tokens],dtype=np.int64)}
            z=enc.run(None,x)[0].mean(axis=0)
            z/=np.linalg.norm(z)
            keys.append(key);features.append(z)
    mat=np.stack(features)
    def build_graph(weight):
        v=trim(O.load(HERE/weight),['pixel_values'],['image_embeds'])
        static_shape(v.graph.input[0],[1,3,224,224])
        static_shape(v.graph.output[0],[1,512])
        v.graph.initializer.append(O.numpy_helper.from_array(mat.T.copy(),'topic_prototypes'))
        v.graph.node.append(O.helper.make_node('MatMul',['image_embeds','topic_prototypes'],['topics']))
        v.graph.output.append(O.helper.make_tensor_value_info('topics',O.TensorProto.FLOAT,[1,len(mat)]))
        O.checker.check_model(v)
        z=session(v).run(None,{'pixel_values':np.zeros([1,3,224,224],dtype=np.float32)})[1]
        assert np.isfinite(z).all()
        return v
    exported(build_graph('model_quantized.onnx'),DST/'scene.onnx')
    exported(build_graph('model.onnx'),HERE/'ref.onnx')
    (HERE/'keys.json').write_text(json.dumps(keys))
    print(keys)
def bird():
    source=HERE/'object_detection_yolox_2022nov.onnx'
    b=O.load(source)
    ops=[]
    for w in b.graph.initializer:
        if w.data_type!=O.TensorProto.FLOAT or np.prod(w.dims)<256: continue
        v=O.numpy_helper.to_array(w).astype(np.float16)
        assert np.isfinite(v).all()
        name=w.name
        w.CopyFrom(O.numpy_helper.from_array(v,name+'_fp16'))
        ops.append(O.helper.make_node('Cast',[name+'_fp16'],[name],to=O.TensorProto.FLOAT))
    nodes=list(b.graph.node); del b.graph.node[:];b.graph.node.extend(ops+nodes)
    O.checker.check_model(b)
    out=session(b).run(None,{'images':np.zeros((1,3,640,640),dtype=np.float32)})[0]
    assert out.shape==(1,8400,85)
    exported(b,DST/'birds.onnx')
if __name__=='__main__':build();bird()
