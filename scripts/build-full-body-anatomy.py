"""Full-body expansion of the BodyParts3D raster pipeline.
Use the official IS-A ontology and source mesh archive; never invent geometry.
Mandatory phase-one bones and leg muscles must all resolve. Additional roles
are included only when every requested component resolves.
"""
import argparse,gzip,importlib.util,json,pathlib,re,sys,tempfile,zipfile
import numpy as np
HERE=pathlib.Path(__file__).parent
def module(name,file):
    spec=importlib.util.spec_from_file_location(name,HERE/file)
    obj=importlib.util.module_from_spec(spec);sys.modules[name]=obj;spec.loader.exec_module(obj);return obj
source=module("bp3d_source","build-bodyparts3d-pack.py")
# Use a normal import path so numba cache can resolve this module.
sys.path.insert(0,str(HERE))
render=module("bp2d_render","render-bodyparts2d.py")
sys.modules["bp2d_render"]=render
ATTRIBUTION=source.ATTRIBUTION
import ecorche_supplement as supplemental
# Explicit FMA concepts from the official IS-A part-name table.
SKULL=[52734,52735,52736,52738,52739,52740,52788,52789,52892,52893,52748,53645,53646,53647,53648,53649,53650,53655,53656,54737,54738]
BONES=SKULL+[16202,16586,16587,23464,23465,23467,23468,24474,24475,24477,24478,24480,24481,24486,24487,24482,24483,24497,24498,24500,24501,24507,24508,24509,24510,24511,24512,24513,24514,24515,24516,24521,24522,24523,24524,24525,24526,24528,24529]
# Hands and toe phalanges: select exact named concepts, not neighboring tissue.
BONE_NAMES=re.compile(r"^(?:(?:left|right) )?(?:(?:first|second|third|fourth|fifth) metacarpal bone|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|(?:proximal|middle|distal) phalanx of (?:left |right )?(?:thumb|index finger|middle finger|ring finger|little finger|big toe|second toe|third toe|fourth toe|little toe)|coccyx)$")
REQUIRED={
 "gluteMax":[22328,22329],"gluteMed":[22330,22331],"gluteMin":[22332,22333],
 "rectFem":[38928,38929],"vastLat":[38930,38931],"vastMed":[38932,38933],"vastInt":[38934,38935],
 "bfLong":[45888,45889],"bfShort":[45891,45892],"semiT":[22358,22359],"semiM":[22448,22449],
 "gastMed":[45957,45958],"gastLat":[45960,45961],"soleus":[22558,22559],"tibAnt":[22544,22545],
}
EXTRA={
 "teresMajor":[32551,32552],"supra":[32544,32545],"infra":[32547,32548],"teresMinor":[32553,32554],
 "biLong":[37686,37687],"biShort":[37684,37685],"brachialis":[37668,37669],"brachioradialis":[38486,38487],
 "triLong":[37699,37700],"triLateral":[37697,37698],"triMedial":[37695,37696],
 "grip":[38470,38471,38479,38480,38482,38484],
 "wristFlex":[38460,38461,38617,38618,38619,38620,38463,38464],
 "wristExt":[38495,38496,38498,38499,38507,38508],
 "addLong":[22456,22457],"addMagnus":[22459,22460],"addBrevis":[22452,22454],"gracilis":[43883,43884],
 "iliopsoas":[22322,22323,22342,22343],"sartorius":[22354,22355],
}
# Some source concepts use alternate terminology. Require bilateral exact
# matches; an unresolved muscle is explicitly listed as missing.
NAMED={
 "lats":["latissimus dorsi","latissimus dorsi muscle"],
 "erectors":["erector spinae","erector spinae muscle"],
 "multifidus":["multifidus","multifidus muscle","multifidi"],
 "subscap":["subscapularis","subscapularis muscle"],
 "rectus":["rectus abdominis","rectus abdominis muscle"],
 "oblique":["external oblique","external abdominal oblique","external oblique muscle of abdomen"],
 "internalOblique":["internal oblique","internal abdominal oblique","internal oblique muscle of abdomen","internal abdominal oblique muscle","internal oblique muscle"],
 "transverse":["transversus abdominis","transverse abdominal muscle","transversus abdominis muscle","transverse muscle of abdomen","transverse abdominal muscle of abdomen"],
}
ANGLES=[("front",0),("back",np.pi),("sideA",np.pi/2),("sideB",-np.pi/2),("oblique",np.pi/4),("obliqueBack",3*np.pi/4)]
def tables(folder):
    names={};elements={}
    for line in (folder/"isa_parts_list_e.txt").read_text(encoding="utf-8-sig").splitlines()[1:]:
        row=line.split("\t")
        if len(row)>=3:names[row[0]]=row[2].strip().lower()
    for line in (folder/"isa_element_parts.txt").read_text(encoding="utf-8-sig").splitlines()[1:]:
        row=line.split("\t")
        if len(row)>=3:elements.setdefault(row[0],set()).add(row[2])
    return names,elements
def build(folder,out,size=960,ecorche=None):
    names,elements=tables(folder);meshes=[];used={};coverage={};missing=[];reference={}
    with zipfile.ZipFile(folder/source.ARCHIVE) as archive:
        files={pathlib.PurePosixPath(f).stem.upper():f for f in archive.namelist() if f.lower().endswith(".obj")}
        def add(role,ids,required=True,allow_bone_overlap=False):
            chosen={}
            for fid in ids:
                fma="FMA"+str(fid)
                es=elements.get(fma,set())
                if fma not in names or not es or any(e.upper() not in files for e in es):
                    if required:raise ValueError("Missing required anatomy concept "+fma+" for "+role)
                    missing.append(role);print("Unavailable",role,fma,flush=True);return False
                for e in es:chosen.setdefault(e,fma)
            if not chosen:
                if required:raise ValueError("No elements for "+role)
                missing.append(role);return False
            # Reject accidental cross-role duplication before adding any meshes.
            conflicts=[e for e in chosen if e in used and used[e]!=role]
            if conflicts:
                if required:raise ValueError("Source element assigned to multiple muscle roles: "+str(conflicts))
                missing.append(role);return False
            new=[]
            for e,fma in sorted(chosen.items()):
                if e in used:continue
                member=files[e.upper()]
                if archive.getinfo(member).file_size>32*1024*1024:raise ValueError("Oversized source mesh")
                v,i=source.obj(archive.read(member))
                v=np.asarray(v,dtype=np.float64).reshape(-1,3);i=np.asarray(i,dtype=np.int32).reshape(-1,3)
                new.append((e,fma,(role,v,render.normals(v,i),i)))
            for e,fma,mesh in new:used[e]=role;meshes.append(mesh)
            coverage.setdefault(role,[]).extend({"fma":"FMA"+str(fid),"element":e,"name":names["FMA"+str(fid)]} for fid in ids for e in sorted(elements["FMA"+str(fid)]))
            print(role,len(new),"new meshes",flush=True);return True
        for role,ids in source.SPEC:add(role,ids)
        add("bone",BONES)
        # Extra hand/foot structures are individually verified, and duplicates
        # with already selected compound bone concepts are harmless.
        for fma,name in names.items():
            if BONE_NAMES.fullmatch(name) and elements.get(fma) and all(e.upper() in files for e in elements[fma]):
                add("bone",[int(fma[3:])],False)
        for role,ids in REQUIRED.items():add(role,ids)
        for role,ids in EXTRA.items():add(role,ids,False)
        # Some atlas concepts only expose a generic (bilateral) source mesh.
        # Accept exact anatomical names only; require both sides of the body
        # to be represented before using a generic concept. Never mirror a
        # unilateral mesh or substitute neighbouring tissue.
        bone_vertices=np.concatenate([v for r,v,_,_ in meshes if r=="bone"])
        mid_x=(bone_vertices[:,0].min()+bone_vertices[:,0].max())/2
        def mesh_ids(fma):
            es=elements.get(fma,set())
            return es if es and all(e.upper() in files for e in es) else set()
        def spans_both_sides(fma):
            xs=[]
            for e in mesh_ids(fma):
                member=files[e.upper()]
                if archive.getinfo(member).file_size>32*1024*1024:return False
                vertices,_=source.obj(archive.read(member))
                xs.append(np.asarray(vertices,dtype=np.float64).reshape(-1,3)[:,0])
            if not xs:return False
            x=np.concatenate(xs)
            if not np.isfinite(x).all():return False
            lo,hi=x.min(),x.max()
            span=hi-lo
            return span>0 and min(mid_x-lo,hi-mid_x)>=.25*span
        for role,aliases in NAMED.items():
            candidates=[]
            for side in ("right","left"):
                terms={term for a in aliases for term in (side+" "+a,a+" of "+side+" side",a+" ("+side+")",a+", "+side)}
                matches=[int(fma[3:]) for fma,name in names.items() if name in terms and mesh_ids(fma)]
                if len(matches)!=1:break
                candidates.extend(matches)
            if len(candidates)==2:
                if add(role,candidates,False):continue
            generic=[fma for fma,name in names.items() if name in aliases and mesh_ids(fma) and spans_both_sides(fma)]
            if len(generic)==1 and add(role,[int(generic[0][3:])],False):
                print("Resolved bilateral aggregate",role,generic[0],flush=True)
                continue
            missing.append(role)
            print("Unavailable",role,"no unique bilateral source concept",flush=True)
        if ecorche is not None:
            for fid in supplemental.ANCHORS:
                key="FMA"+str(fid)
                es=mesh_ids(key)
                if es:
                    reference[key]=np.concatenate([np.asarray(source.obj(archive.read(files[e.upper()]))[0],dtype=np.float64).reshape(-1,3) for e in sorted(es)])
            for role,parts in supplemental.supplements(ecorche,reference,sorted(set(missing)-set(coverage))):
                for v,i,record in parts:
                    meshes.append((role,v,render.normals(v,i),i))
                    coverage.setdefault(role,[]).append(record)
                print("Supplemented",role,len(parts),"source meshes",flush=True)
    coverage={r:list({(x.get("fma"),x["element"]):x for x in rows}.values()) for r,rows in coverage.items()}
    roles=["bone"]+sorted(r for r in coverage if r!="bone")
    missing=sorted(set(missing)-set(roles))
    if ecorche is not None and (missing or len(roles)!=55):raise ValueError("Complete pack requires all 54 muscle roles: "+str(missing))
    # Validate skeleton spans the entire source body and skull and leg bones
    # exist. A bad or cropped source must not publish as full body.
    bone=np.concatenate([v for r,v,_,_ in meshes if r=="bone"])
    span=bone.max(axis=0)-bone.min(axis=0)
    if span[1]<1.5*max(span[0],span[2]):raise ValueError("Expected upright full-body skeleton")
    pec=np.concatenate([v for r,v,_,_ in meshes if r in ("pecClav","pecStern")]).mean(axis=0)
    trap=np.concatenate([v for r,v,_,_ in meshes if r.startswith("trap")]).mean(axis=0)
    front=0. if pec[2]>trap[2] else np.pi
    views=[]
    for id,delta in ANGLES:
        views.append({"id":id,"layers":render.render(meshes,front+delta,roles=roles,size=size)})
        print("Rendered",id,flush=True)
    pack={"schema":4 if ecorche is not None else 3 if size==1920 else 2,"source":"BodyParts3D 4.0 + Ecorche" if ecorche is not None else "BodyParts3D 4.0","attribution":supplemental.ATTRIBUTION if ecorche is not None else ATTRIBUTION,"region":"full-body","width":size,"height":size,"roles":roles,"missingRoles":missing,"coverage":coverage,"views":views}
    if ecorche is not None:pack.update({"licence":"CC BY-SA 4.0","ecorcheRevision":supplemental.REV})
    raw=json.dumps(pack,separators=(",",":"),allow_nan=False).encode()
    out.parent.mkdir(parents=True,exist_ok=True)
    data=gzip.compress(raw,compresslevel=9,mtime=0)
    if len(data)>25*1024*1024 or len(raw)>40*1024*1024:raise ValueError("Full-body pack exceeds size limits")
    out.write_bytes(data)
    print(f"{len(meshes)} source meshes; {len(roles)} roles; {len(data):,} bytes. Unavailable: {missing}",flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--source",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--size",type=int,choices=[960,1920],default=960);p.add_argument("--ecorche",action="store_true");a=p.parse_args()
    if a.ecorche and a.size!=1920:p.error("Complete pack requires 1920 resolution")
    if a.source:
        ep=a.source/"ecorche.glb" if a.ecorche else None
        if ep is not None and not ep.exists():supplemental.download(ep)
        build(a.source,a.out,a.size,ep)
    else:
        with tempfile.TemporaryDirectory() as d:
            folder=pathlib.Path(d)
            for file,limit in [(source.ARCHIVE,180*1024*1024),("isa_parts_list_e.txt",2*1024*1024),("isa_element_parts.txt",4*1024*1024)]:source.download(file,folder/file,limit)
            ep=folder/"ecorche.glb" if a.ecorche else None
            if ep is not None:supplemental.download(ep)
            build(folder,a.out,a.size,ep)
