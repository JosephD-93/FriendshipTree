// Preferred product identities are stored on saved profiles (existing profile sync).
// A supplemental profile only fills missing compatible nutrients; never replace
// a known zero, fortification, sodium, sugars, energy or label macros.
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const valid=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const groups=[
 ["tempeh",/\btempeh\b/,/\b(pieces|bbq|burger|fried|bacon|sandwich|stir fry)\b/],
 ["hummus",/\b(hummus|houmous)\b/,/\b(chocolate|sandwich|wrap|chips|crisps)\b/],
 ["wholemeal",/\b(wholemeal|whole wheat|wholegrain|whole grain)\b.*\b(bread|toast)\b|\bbread\b.*\b(wholemeal|whole wheat|wholegrain|whole grain)\b/,/\b(flour|mix|sandwich|croutons|crumbs)\b/],
 ["paprika",/\bpaprika\b/,/\b(chips|crisps|sauce|chicken|potato|seasoning mix)\b/],
 ["peanut butter",/\bpeanut butter\b/,/\b(powder|bar|cups|candy|chocolate|sandwich)\b/],
 ["oats",/\b(?:rolled oats|porridge oats|oat flakes|oats raw|oats dry)\b/,/\b(cooked|instant|flavoured|bar|biscuit|milk|drink|granola)\b/],
 ["chickpeas",/\b(?:chickpeas|garbanzo beans)\b.*\b(?:cooked|boiled|canned|tinned|drained)\b|\b(?:cooked|boiled|canned|tinned|drained)\b.*\bchickpeas\b/,/\b(dry|raw|flour|roasted|hummus|curry)\b/],
 ["lentils",/\blentils\b.*\b(?:cooked|boiled|canned|tinned|drained)\b|\b(?:cooked|boiled|canned|tinned|drained)\b.*\blentils\b/,/\b(dry|raw|flour|soup|curry)\b/],
 ["tofu",/\btofu\b/,/\b(fried|silken|dessert|burger|breaded|sandwich)\b/]
];
function group(p){const n=norm(p?.name);return groups.find(([,yes,no])=>yes.test(n)&&!no.test(n))?.[0]||null}
const mineralIds=["magnesium","phosphorus","potassium","zinc","copper","manganese","selenium"];
export function preferredProfile(query,profiles,basis){
 const name=norm(query);if(!name)return null;
 const matches=Object.values(profiles||{}).filter(p=>p?.id&&p.nutrients&&(!basis||p.basis===basis)&&["g","ml"].includes(p.basis)&&(p.preferredNames||[]).some(a=>norm(a)===name));
 return matches.length===1?matches[0]:null;
}
export function setPreferredFood(profiles,profile,alias){
 const name=norm(alias);if(!name||name.length>100||!profile?.id||!["g","ml"].includes(profile.basis))throw Error("Choose a product, confirmed nutrition basis and everyday name");
 const out={...profiles};
 for(const [id,p] of Object.entries(out))if((p.preferredNames||[]).some(a=>norm(a)===name))out[id]={...p,preferredNames:p.preferredNames.filter(a=>norm(a)!==name)};
 const old=out[profile.id]||{};
 out[profile.id]={...old,...profile,preferredNames:[...new Set([...(old.preferredNames||[]).filter(a=>norm(a)!==name),name])]};
 return out;
}
export function supplementProfile(primary,profiles){
 if(!primary||primary.basis!=="g")return null;
 const g=group(primary);if(!g)return null;
 // Only comparable core composition. Leave label values, vitamins and
 // formulation-dependent minerals such as calcium and iron unknown.
 const candidates=Object.values(profiles||{}).filter(p=>p.id!==primary.id&&p.basis===primary.basis&&["UK CoFID","USDA FoodData Central"].includes(p.source)&&group(p)===g).flatMap(p=>{
  const a=primary.nutrients||{},b=p.nutrients||{};
  const comparisons=["protein","fat","kcal"].filter(k=>valid(a[k])&&valid(b[k]));
  if(comparisons.length<2||comparisons.some(k=>Math.abs(a[k]-b[k])>Math.max(k==="kcal"?60:3,.35*Math.max(a[k],b[k]))))return [];
  const nutrients=Object.fromEntries(mineralIds.filter(k=>!valid(a[k])&&valid(b[k])).map(k=>[k,b[k]]));
  if(!Object.keys(nutrients).length)return [];
  const score=comparisons.reduce((s,k)=>s+Math.abs(a[k]-b[k])/Math.max(1,a[k],b[k]),0)/comparisons.length;
  return [{p,nutrients,score}];
 }).sort((a,b)=>a.score-b.score||(b.p.source==="UK CoFID")-(a.p.source==="UK CoFID")||Object.keys(b.nutrients).length-Object.keys(a.nutrients).length||a.p.id.localeCompare(b.p.id));
 const best=candidates[0];
 return best?{...best.p,nutrients:best.nutrients,detail:"Estimated missing minerals only · "+best.p.name}:null;
}
export function supplementRows(rows,profiles){
 return rows.map(r=>{
  if(!r.profile||r.equivalentProfile||r.profile.basis!==r.unit)return r;
  const fallback=supplementProfile(r.profile,profiles);
  return fallback?{...r,equivalentProfile:fallback}:r;
 });
}
