#!/usr/bin/env python3
"""Build a bounded UK subset of the Open Food Facts database (ODbL 1.0).

Streams the upstream JSONL export, retains only UK product nutrition/serving
fields and writes a separate attributed database. This is a subset, not a
complete UK catalogue. No images or other database sources are merged into it.
"""
import argparse, csv, gzip, json, math, re, urllib.request, zipfile, heapq, io, sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

SOURCE="https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz"
CSV_SOURCE="https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
COUNTRY="en:united-kingdom"
COUNTRY_NAMES={COUNTRY,"united kingdom","uk","en:uk","great britain","en:great-britain","gb"}
STATS=Counter()
def uk_record(p):
    tags=[]
    for key in ("countries_tags","main_countries_tags","countries_en","countries"):
        v=p.get(key)
        tags.extend(v if isinstance(v,list) else str(v or "").split(","))
    return any(str(t).strip().lower() in COUNTRY_NAMES for t in tags)
def product_name(p):
    for key in ("product_name_en","product_name"):
        value=p.get(key)
        if isinstance(value,str) and value.strip(): return value.strip()
        if isinstance(value,list):
            for x in value:
                if isinstance(x,dict) and x.get("lang") in ("en","main") and isinstance(x.get("text"),str) and x["text"].strip(): return x["text"].strip()
    return ""
FIELDS=("code","product_name","brands","serving_size","serving_quantity","serving_quantity_unit","product_quantity","product_quantity_unit","nutrition_data_per")
NUTRIENTS={"energy-kcal","energy","proteins","carbohydrates","fat","fiber","sugars","saturated-fat","monounsaturated-fat","polyunsaturated-fat","sodium","calcium","iron","magnesium","phosphorus","potassium","zinc","copper","manganese","selenium","vitamin-c","vitamin-d","vitamin-e","vitamin-k","vitamin-b1","vitamin-b2","vitamin-pp","pantothenic-acid","vitamin-b6","vitamin-b12","cholesterol"}
def clean(p):
    STATS["rows"]+=1
    if not uk_record(p): return None
    STATS["uk"]+=1
    code=str(p.get("code") or "")
    name=product_name(p)
    if not re.fullmatch(r"[0-9]{8,14}",code) or not name: return None
    STATS["named"]+=1
    # Only retain source values already normalised to 100g/100ml by OFF.
    n={}
    raw=p.get("nutriments")
    if not isinstance(raw,dict): raw={k:v for k,v in p.items() if k.endswith("_100g")}
    for k,v in raw.items():
        if not k.endswith("_100g") or k[:-5] not in NUTRIENTS or isinstance(v,bool): continue
        try: value=float(v)
        except (TypeError,ValueError): continue
        if math.isfinite(value) and 0<=value<=100000: n[k]=value
    if not any(k in n for k in ("energy-kcal_100g","energy_100g","proteins_100g","fat_100g","carbohydrates_100g")): return None
    out={k:p[k] for k in FIELDS if isinstance(p.get(k),(str,int,float)) and not isinstance(p.get(k),bool)}
    STATS["usable"]+=1
    out["code"]=code
    out["product_name"]=name
    ingredients=[]
    for x in (p.get("ingredients") or [])[:100] if isinstance(p.get("ingredients"),list) else []:
        if not isinstance(x,dict) or not isinstance(x.get("text"),str): continue
        y={"text":x["text"][:180]}
        percent=x.get("percent")
        if isinstance(percent,(int,float)) and not isinstance(percent,bool) and math.isfinite(percent) and 0<percent<=100: y["percent"]=percent
        ingredients.append(y)
    if ingredients: out["ingredients"]=ingredients
    for k in ("ingredients_text_en","ingredients_text"):
        if isinstance(p.get(k),str) and p[k].strip():
            out["ingredients_text"]=p[k][:3000];break
    for k,v in list(out.items()):
        if isinstance(v,str): out[k]=v[:300]
    out["nutriments"]=n
    # No inference of solid/liquid basis: app requests label confirmation.
    score=(sum(k in n for k in ("energy-kcal_100g","proteins_100g","fat_100g","carbohydrates_100g","fiber_100g")), len(n), int(float(p.get("last_modified_t") or 0)),code)
    return score,out

def build_records(records,limit):
    best=[]; serial=0
    for record in records:
        try: result=clean(record)
        except (ValueError,TypeError,AttributeError): continue
        if not result: continue
        score,p=result; serial+=1
        item=(score,serial,p)
        if len(best)<limit: heapq.heappush(best,item)
        elif item[:2]>best[0][:2]: heapq.heapreplace(best,item)
    products={p["code"]:p for _,_,p in sorted(best,reverse=True)}
    return list(products.values())
def json_records(stream):
    for line in stream:
        try: yield json.loads(line)
        except (ValueError,UnicodeError): STATS["invalid_json"]+=1
def build(stream,limit): return build_records(json_records(stream),limit)
def csv_records(stream):
    csv.field_size_limit(10*1024*1024)
    rows=csv.DictReader(stream,delimiter="\t")
    fields=set(rows.fieldnames or [])
    if not {"code","product_name"}.issubset(fields) or not fields.intersection({"countries_tags","countries_en","countries"}) or not fields.intersection({"proteins_100g","fat_100g","energy-kcal_100g","energy_100g"}): raise ValueError("Unexpected OFF TSV columns")
    yield from rows
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--input",help="Local Open Food Facts JSONL.gz fixture; otherwise streams upstream")
    ap.add_argument("--format",choices=["jsonl","tsv"],default="tsv")
    ap.add_argument("--output",default="uk-product-pack.zip")
    ap.add_argument("--limit",type=int,default=30000)
    a=ap.parse_args()
    if not 1<=a.limit<=30000: raise SystemExit("Invalid product limit")
    source=CSV_SOURCE if a.format=="tsv" else SOURCE
    parser=csv_records if a.format=="tsv" else json_records
    if a.input:
        with gzip.open(a.input,"rt",encoding="utf-8",newline="") as s: products=build_records(parser(s),a.limit)
    else:
        req=urllib.request.Request(source,headers={"User-Agent":"FriendshipTree UK nutrition pack builder (github.com/JosephD-93/FriendshipTree)"})
        with urllib.request.urlopen(req,timeout=120) as response:
            with gzip.GzipFile(fileobj=response) as stream:
                with io.TextIOWrapper(stream,encoding="utf-8",newline="") as s: products=build_records(parser(s),a.limit)
    print("Source diagnostics:",dict(STATS),flush=True)
    if not products or (not a.input and len(products)<1000): raise SystemExit("Unexpectedly small source result; not publishing")
    payload={"schema":1,"source":"Open Food Facts","license":"ODbL-1.0","country":COUNTRY,"sourceUrl":source,"createdAt":datetime.now(timezone.utc).isoformat(),"products":products}
    with zipfile.ZipFile(a.output,"w",zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        z.writestr("uk-product-pack.json",json.dumps(payload,ensure_ascii=False,separators=(",",":"),allow_nan=False))
        z.writestr("ATTRIBUTION.txt","Contains information from Open Food Facts (https://world.openfoodfacts.org/data), made available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Derived UK subset distributed under the same license. Source: "+source+"\nNo images included. Contributor-supplied values may be incomplete. Verify label basis and nutrition.\n")
    if Path(a.output).stat().st_size>20*1024*1024: raise SystemExit("Pack exceeds app limit")
    print(f"Validated {len(products)} products; {Path(a.output).stat().st_size} bytes")
if __name__=="__main__": main()
