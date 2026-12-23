"""Pre-render the validated BodyParts3D chest mesh pack into independent PNG
layers. All triangle projection, depth testing, and lighting happen on CI.
The phone only composites static images. Individual layer overlap order is
approximate; isolated/deep views avoid implying that every surface is visible.
"""
import argparse, base64, gzip, io, json, pathlib
import numpy as np
from numba import njit
from PIL import Image, ImageFilter

SIZE=640
ROLES=["bone","pecClav","pecStern","deltFront","deltSide","deltRear","pecMinor","serratus","trapLower","trapMiddle","trapUpper","rhomboids"]
DEEP={"pecMinor","rhomboids","serratus"}
@njit(cache=True)
def raster(v,n,f,depth,light):
    height,width=depth.shape
    for a,b,c in f:
        x0,y0,z0=v[a];x1,y1,z1=v[b];x2,y2,z2=v[c]
        denom=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
        if abs(denom)<1e-9:continue
        for y in range(max(0,int(np.floor(min(y0,y1,y2)))),min(height-1,int(np.ceil(max(y0,y1,y2))))+1):
            for x in range(max(0,int(np.floor(min(x0,x1,x2)))),min(width-1,int(np.ceil(max(x0,x1,x2))))+1):
                u=((y1-y2)*(x+.5-x2)+(x2-x1)*(y+.5-y2))/denom
                w=((y2-y0)*(x+.5-x2)+(x0-x2)*(y+.5-y2))/denom
                q=1-u-w
                if min(u,w,q)<-1e-6:continue
                z=u*z0+w*z1+q*z2
                if z<=depth[y,x]:continue
                depth[y,x]=z
                nx=u*n[a,0]+w*n[b,0]+q*n[c,0]
                ny=u*n[a,1]+w*n[b,1]+q*n[c,1]
                nz=u*n[a,2]+w*n[b,2]+q*n[c,2]
                norm=max(1e-10,np.sqrt(nx*nx+ny*ny+nz*nz))
                # Two-sided lighting tolerates inconsistent winding in source mesh.
                sign=1. if nz>=0 else -1.
                diffuse=max(0.,sign*(-.35*nx+.55*ny+.76*nz)/norm)
                light[y,x]=int(255*(.43+.57*min(1.,diffuse)))

def normals(v,f):
    n=np.zeros_like(v)
    face=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3):np.add.at(n,f[:,k],face)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)

def png(im):
    b=io.BytesIO();im.save(b,format="PNG",optimize=True)
    return base64.b64encode(b.getvalue()).decode("ascii")

def render(meshes,angle,roles=ROLES,size=SIZE):
    c,s=np.cos(angle),np.sin(angle)
    rot=np.array([[c,0,s],[0,1,0],[-s,0,c]])
    transformed=[(role,v@rot.T,n@rot.T,f) for role,v,n,f in meshes]
    allv=np.concatenate([v for _,v,_,_ in transformed])
    lo,hi=allv.min(axis=0),allv.max(axis=0)
    centre=(lo+hi)/2;scale=(size-28)/max(hi[0]-lo[0],hi[1]-lo[1],1)
    layers=[]
    for role in roles:
        depth=np.full((size,size),-np.inf);light=np.zeros((size,size),dtype=np.uint8)
        for r,v,n,f in transformed:
            if r!=role:continue
            p=v.copy();p[:,0]=(v[:,0]-centre[0])*scale+size/2;p[:,1]=(centre[1]-v[:,1])*scale+size/2
            raster(p,n,f,depth,light)
        mask=np.isfinite(depth)
        if not mask.any():raise ValueError("Missing projected layer: "+role)
        # Precompute a crisp, independent silhouette boundary, including holes.
        alpha=Image.fromarray(mask.astype(np.uint8)*255)
        border=np.asarray(alpha)-np.asarray(alpha.filter(ImageFilter.MinFilter(3)))
        rgba=np.zeros((size,size,4),dtype=np.uint8)
        rgba[:,:,:3]=light[:,:,None];rgba[:,:,3]=np.asarray(alpha)
        image=Image.fromarray(rgba,"RGBA");box=alpha.getbbox()
        edge=np.zeros_like(rgba);edge[:,:,:3]=255;edge[:,:,3]=border
        layers.append({"role":role,"depth":float(np.median(depth[mask])),"x":box[0],"y":box[1],"w":box[2]-box[0],"h":box[3]-box[1],"image":png(image.crop(box)),"edge":png(Image.fromarray(edge,"RGBA").crop(box))})
    # Bones behind translucent muscles; muscle layer ordering is by projected
    # median visible depth, not an exact anatomical visibility claim.
    layers.sort(key=lambda m:(m["role"]!="bone",m["depth"]))
    for m in layers:del m["depth"]
    return layers

def build(source,out):
    with gzip.open(source,"rt",encoding="utf-8") as f:p=json.load(f)
    if p.get("schema")!=1 or p.get("region")!="chest-shoulders" or p.get("source")!="BodyParts3D 4.0":raise ValueError("Wrong source package")
    meshes=[]
    for m in p["meshes"]:
        v=np.asarray(m["v"],dtype=np.float64).reshape(-1,3)
        f=np.asarray(m["i"],dtype=np.int32).reshape(-1,3)
        if m["role"] not in ROLES or not np.isfinite(v).all() or f.min()<0 or f.max()>=len(v):raise ValueError("Invalid mesh")
        meshes.append((m["role"],v,normals(v,f),f))
    # Infer anterior direction from the pectoral and trapezius surfaces,
    # rather than assuming the archive's Y-axis sign.
    pec=np.concatenate([v for r,v,_,_ in meshes if r in ("pecClav","pecStern")]).mean(axis=0)
    trap=np.concatenate([v for r,v,_,_ in meshes if r.startswith("trap")]).mean(axis=0)
    front=0. if pec[2]>trap[2] else np.pi
    views=[]
    for id,delta in [("front",0),("back",np.pi),("sideA",np.pi/2),("sideB",-np.pi/2),("oblique",np.pi/4)]:
        views.append({"id":id,"layers":render(meshes,front+delta)})
        print("Rendered",id,flush=True)
    pack={"schema":1,"source":p["source"],"attribution":p["attribution"],"region":p["region"],"width":SIZE,"height":SIZE,"views":views}
    raw=json.dumps(pack,separators=(",",":"),allow_nan=False).encode()
    out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    if out.stat().st_size>25*1024*1024 or len(raw)>40*1024*1024:out.unlink();raise ValueError("2D pack exceeds limit")
    print(f"{len(views)} fixed views; {out.stat().st_size:,} bytes")
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--source",type=pathlib.Path,required=True);a.add_argument("--out",type=pathlib.Path,required=True);p=a.parse_args();build(p.source,p.out)
