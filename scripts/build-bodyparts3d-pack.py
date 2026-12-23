"""Build the optional pilot from official BodyParts3D 4.0 source data.

No meshes are bundled with the app. Use the same coordinates for all meshes,
and never manufacture a missing part or silently substitute a muscle head.
"""
import argparse, gzip, json, math, pathlib, re, tempfile, urllib.request, zipfile

BASE="https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/"
ARCHIVE="isa_BP3D_4.0_obj_99.zip"
ATTRIBUTION="BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
SPEC=[["pecClav",[34690,34691]],["pecStern",[79979,79980]],["deltFront",[34680,34681]],["deltSide",[34682,34683]],["deltRear",[34684,34685]],["pecMinor",[13375,13376]],["serratus",[13398,13399]],["trapLower",[33581,33583]],["trapMiddle",[33584,33585]],["trapUpper",[33586,33587]],["rhomboids",[13381,13382,13383,13384]],["bone",[13322,13323,13395,13396,23130,23131,7486,7487,7488,7857,7882,7909,7957,8066,8175,8229,8283,8364,8445,8531,8533,7987,8012,8039,8148,8093,8202,8256,8310,8391,8472,8532,8534,7875,7886,7913,7976,8070,8194,8248,8005,8031,8058,8167,8112,8221,8275]]]
def download(name,dest,limit):
    with urllib.request.urlopen(BASE+name,timeout=90) as src,open(dest,"wb") as out:
        total=0
        while True:
            block=src.read(1024*1024)
            if not block: break
            total+=len(block)
            if total>limit: raise ValueError("Source exceeds size limit: "+name)
            out.write(block)
def obj(data):
    vertices=[]; indices=[]
    for line in data.decode("utf-8",errors="strict").splitlines():
        row=line.split()
        if not row: continue
        if row[0]=="v":
            if len(row)<4: raise ValueError("Invalid vertex")
            xyz=list(map(float,row[1:4]))
            if not all(math.isfinite(v) and abs(v)<100000 for v in xyz): raise ValueError("Invalid coordinate")
            # BP3D Z-up to renderer Y-up; preserve positions and handedness.
            x,y,z=xyz;vertices.extend([round(x,2),round(z,2),round(-y,2)])
        elif row[0]=="f":
            n=len(vertices)//3
            face=[int(x.split("/")[0]) for x in row[1:]]
            if any(x==0 for x in face): raise ValueError("Invalid face")
            face=[x-1 if x>0 else n+x for x in face]
            if len(face)<3 or any(x<0 or x>=n for x in face): raise ValueError("Invalid face")
            for j in range(1,len(face)-1):indices.extend([face[0],face[j],face[j+1]])
    if not vertices or not indices: raise ValueError("Empty mesh")
    return vertices,indices
def pack_mesh(file_id,fma,name,role,vertices,indices,index):
    # The old APK accepts numeric FJ-shaped keys only. These are package-local
    # identifiers, not source ontology identifiers. Keep the original element
    # ID verbatim as sourceId for provenance, including any archive suffix.
    # Use a reserved numerical range so these cannot be confused with FJ IDs.
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,100}",file_id):
        raise ValueError("Unexpected source element ID: "+repr(file_id))
    name=name.strip()
    if not name or len(name.encode("utf-16-le"))//2>150:
        raise ValueError("Invalid source name for "+fma+": "+repr(name))
    if len(vertices)<9 or len(vertices)%3 or len(indices)<3 or len(indices)%3:
        raise ValueError("Invalid mesh dimensions: "+file_id)
    return {"id":"FJ"+str(900000000+index),"sourceId":file_id,"fma":fma,"name":name,"role":role,"v":vertices,"i":indices}

def build(source,out):
    names={}
    for line in (source/"isa_parts_list_e.txt").read_text(encoding="utf-8-sig").splitlines()[1:]:
        cols=line.split("\t")
        if len(cols)>=3:names[cols[0]]=cols[2]
    elements={}
    for line in (source/"isa_element_parts.txt").read_text(encoding="utf-8-sig").splitlines()[1:]:
        cols=line.split("\t")
        if len(cols)>=3: elements.setdefault(cols[0],set()).add(cols[2])
    meshes=[];used=set()
    with zipfile.ZipFile(source/ARCHIVE) as z:
        files={pathlib.PurePosixPath(f).stem.upper():f for f in z.namelist() if f.lower().endswith(".obj")}
        for role,ids in SPEC:
            for number in ids:
                fma="FMA"+str(number)
                if fma not in names or not elements.get(fma): raise ValueError("Missing concept: "+fma)
                for file_id in sorted(elements[fma]):
                    if file_id in used: raise ValueError("Duplicate anatomy element: "+file_id)
                    member=files.get(file_id.upper())
                    if not member: raise ValueError("Missing source mesh: "+file_id)
                    if z.getinfo(member).file_size>32*1024*1024: raise ValueError("Oversized mesh")
                    vertices,indices=obj(z.read(member))
                    meshes.append(pack_mesh(file_id,fma,names[fma],role,vertices,indices,len(meshes)))
                    used.add(file_id)
    raw=json.dumps({"schema":1,"source":"BodyParts3D 4.0","attribution":ATTRIBUTION,"region":"chest-shoulders","meshes":meshes},separators=(",",":"),allow_nan=False).encode()
    if len(raw)>100*1024*1024:raise ValueError("Expanded pack too large")
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    if out.stat().st_size>40*1024*1024:out.unlink();raise ValueError("Compressed pack too large")
    print(f"{len(meshes)} elements; {out.stat().st_size:,} compressed bytes")
def main():
    p=argparse.ArgumentParser();p.add_argument("--source",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args()
    if a.source:build(a.source,a.out);return
    with tempfile.TemporaryDirectory() as tmp:
        source=pathlib.Path(tmp)
        for file,limit in [(ARCHIVE,180*1024*1024),("isa_parts_list_e.txt",2*1024*1024),("isa_element_parts.txt",4*1024*1024)]:download(file,source/file,limit)
        build(source,a.out)
if __name__=="__main__":main()
