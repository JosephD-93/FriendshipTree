"""Import only explicitly named supplemental muscles from a pinned Écorché GLB.

The upstream transform is (x, z, -y) / 1000 plus a translation in Y/Z.
Our BodyParts3D reader uses the same axes in millimetres. Recover the
translation from shared unmodified bone bounds and reject misalignment.
"""
import json,struct,urllib.request
import numpy as np

REV="320805e06aee51e2e6f6b22533eb2a59d43f2d4d"
URL=f"https://raw.githubusercontent.com/Charleeh/ecorche/{REV}/model/ecorche.glb"
ATTRIBUTION="Écorché (Charleeh), derived from BodyParts3D © The Database Center for Life Science and Z-Anatomy by Gauthier Kervyn, via BodyExplorer by Johan Bellander; CC BY-SA 4.0"
PARTS={
 "lats":["latissimus dorsi"],
 "erectors":["iliocostalis cervicis","iliocostalis lumborum","iliocostalis thoracis","longissimus capitis","longissimus cervicis","longissimus thoracis","spinalis thoracis"],
 "multifidus":["multifidus cervicis","multifidus lumborum","multifidus thoracis"],
 "rectus":["rectus abdominis"],"internalOblique":["internal oblique"],"transverse":["transversus abdominis"]
}
ANCHORS=[7487,16202,16586,16587,23130,23131,24474,24475,24477,24478]

def download(path):
    with urllib.request.urlopen(URL,timeout=90) as response:
        data=response.read(24*1024*1024+1)
    if len(data)>24*1024*1024:raise ValueError("Écorché source too large")
    path.write_bytes(data)

def read_glb(path):
    data=path.read_bytes()
    if len(data)>24*1024*1024 or len(data)<20 or struct.unpack_from("<4sII",data)!=(b"glTF",2,len(data)):
        raise ValueError("Invalid Écorché GLB")
    chunks={};offset=12
    while offset<len(data):
        size,kind=struct.unpack_from("<I4s",data,offset);offset+=8
        if offset+size>len(data) or kind in chunks:raise ValueError("Invalid GLB chunk")
        chunks[kind]=data[offset:offset+size];offset+=size
    doc=json.loads(chunks[b"JSON"]);binary=chunks[b"BIN\x00"]
    # Deliberately support only the pinned uncompressed quantized export.
    if doc.get("extensionsUsed",[]) and "EXT_meshopt_compression" in doc["extensionsUsed"]:
        raise ValueError("Use the uncompressed Écorché file")
    roots=doc["scenes"][doc.get("scene",0)]["nodes"]
    if len(roots)!=1:raise ValueError("Unexpected GLB scene")
    nodes=doc["nodes"];root=nodes[roots[0]]
    if root.get("scale")!=[.0001]*3 or root.get("name")!="Ecorche" or any(k in root for k in ("translation","rotation","matrix")):
        raise ValueError("Unexpected Écorché root transform")
    def accessor(idx):
        a=doc["accessors"][idx];b=doc["bufferViews"][a["bufferView"]]
        if b["buffer"]!=0 or "sparse" in a or a.get("normalized") or b.get("extensions"):raise ValueError("Unsupported accessor")
        dtype=np.dtype({5122:"<i2",5123:"<u2",5125:"<u4"}[a["componentType"]])
        n={"SCALAR":1,"VEC3":3}[a["type"]];stride=b.get("byteStride",n*dtype.itemsize)
        start=b.get("byteOffset",0)+a.get("byteOffset",0)
        count=a["count"];end=start+(count-1)*stride+n*dtype.itemsize
        if count<=0 or count>3000000 or stride<n*dtype.itemsize or end>b.get("byteOffset",0)+b["byteLength"] or end>len(binary):
            raise ValueError("Invalid accessor bounds")
        return np.ndarray((count,n),dtype=dtype,buffer=binary,offset=start,strides=(stride,dtype.itemsize)).copy()
    by_name={};by_fma={}
    for group_id in root["children"]:
        group=nodes[group_id]
        if any(k in group for k in ("translation","rotation","scale","matrix")):raise ValueError("Unexpected group transform")
        for node_id in group.get("children",[]):
            node=nodes[node_id];meta=node.get("extras",{})
            if any(k in node for k in ("translation","rotation","scale","matrix","children")):raise ValueError("Unexpected mesh transform")
            if "mesh" not in node:continue
            name=meta.get("name")
            if not name or name in by_name:raise ValueError("Invalid or duplicate source name")
            by_name[name]=(node_id,meta,node["mesh"])
            if meta.get("fma") and meta.get("tissue")=="bone":
                by_fma.setdefault(meta["fma"],[]).append(name)
    def geometry(name):
        node_id,meta,mesh_id=by_name[name];prims=doc["meshes"][mesh_id]["primitives"]
        if len(prims)!=1 or prims[0].get("mode",4)!=4:raise ValueError("Unexpected primitive "+name)
        p=prims[0]
        # Quantized position is in tenths of a millimetre.
        v=accessor(p["attributes"]["POSITION"]).astype(np.float64)*.1
        f=accessor(p["indices"]).astype(np.int32).reshape(-1,3)
        if len(v)<3 or not len(f) or f.min()<0 or f.max()>=len(v) or not np.isfinite(v).all():raise ValueError("Invalid mesh "+name)
        return v,f,node_id,meta
    return by_name,by_fma,geometry

def bounds(v):
    return (v.min(axis=0)+v.max(axis=0))/2,v.max(axis=0)-v.min(axis=0)

def supplements(path,reference,roles):
    by_name,by_fma,geometry=read_glb(path)
    offsets=[]
    for fid in ANCHORS:
        key="FMA"+str(fid)
        if key not in reference or len(by_fma.get(key,[]))!=1:continue
        v,_,_,_=geometry(by_fma[key][0])
        c1,s1=bounds(reference[key]);c2,s2=bounds(v)
        if np.max(np.abs(s1-s2))>8:raise ValueError("Shared bone size mismatch "+key)
        offsets.append(c1-c2)
    if len(offsets)<6:raise ValueError("Insufficient shared skeletal landmarks")
    shift=np.median(offsets,axis=0)
    residual=float(np.max(np.linalg.norm(np.asarray(offsets)-shift,axis=1)))
    if residual>8 or abs(shift[0])>8:raise ValueError("Écorché alignment mismatch: "+str(residual))
    print("Écorché skeletal alignment",len(offsets),"anchors; max residual mm",round(residual,3),flush=True)
    for role in roles:
        if role not in PARTS:continue
        result=[]
        for side in ("Left","Right"):
            for part in PARTS[role]:
                name=side+" "+part
                if name not in by_name:raise ValueError("Missing exact Écorché structure "+name)
                v,f,node_id,meta=geometry(name)
                if meta.get("side")!=side.lower() or meta.get("layer") not in ("deep muscles","superficial muscles") or meta.get("source") not in ("BodyParts3D","Z-Anatomy"):
                    raise ValueError("Unexpected muscle metadata "+name)
                provenance={"element":"ecorche-node-"+str(node_id),"name":name,"dataset":"Ecorche","upstream":meta["source"]}
                if meta.get("fma"):provenance["fma"]=meta["fma"]
                result.append((v+shift,f,provenance))
        yield role,result
