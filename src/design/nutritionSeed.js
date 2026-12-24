// Small offline reference catalogue. USDA FoodData Central (public domain).
// Values are per 100 g unless a declared label serving is converted below.
// Only fields present in the referenced records are included; no missing value
// is defaulted to zero. US equivalents are not UK manufacturer measurements.
// Label figures are rounded; profile provenance is retained on every ingredient.
const record=(id,name,nutrients,detail="SR Legacy",aliases=[])=>({id:"usda:"+id,source:"USDA FoodData Central",sourceId:String(id),url:"https://fdc.nal.usda.gov/food-details/"+id+"/nutrients",name,detail,basis:"g",nutrients,aliases,offline:true});
const label=(id,name,grams,values,aliases)=>record(id,name,Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v*100/grams])),"Branded label · rounded serving converted to 100 g",aliases);
export const LOCAL_NUTRITION_PROFILES=[
 record(171711,"Blueberries, raw",{kcal:57,protein:.74,carbs:14.49,fat:.33,fiber:2.4,sodium:1,vitaminC:9.7,folate:6},"SR Legacy; raw edible portion",["blueberries","blueberry"]),
 record(173944,"Bananas, raw",{kcal:89,protein:1.09,carbs:22.84,fat:.33,fiber:2.6,sugar:12.23,potassium:358,magnesium:27,folate:20,phosphorus:22,calcium:5,iron:.26},"SR Legacy; raw edible portion",["banana","bananas"]),
 {id:"reference:unsweetened-soy-drink",name:"Unsweetened soy milk",source:"Manufacturer label equivalent",url:"https://www.alpro.com/en-gb/products/drinks/soya-no-sugars",basis:"ml",nutrients:{kcal:33,fat:1.9,saturated:.3,carbs:0,sugar:0,fiber:.6,protein:3.3,sodium:36},aliases:["unsweetened soya milk","unsweetened soy drink","unsweetened soya drink"],detail:"Alpro Soya No Sugars example per 100 ml; generic equivalent only; fortification omitted until exact brand confirmed",offline:true},

 record(172688,"Bread, whole-wheat, commercially prepared",{kcal:252,protein:12.45,carbs:42.7,fat:3.5,fiber:6,calcium:161,phosphorus:212,sodium:455},"SR Legacy; wholemeal bread equivalent",["wholemeal bread","wholegrain bread","whole grain bread","whole wheat bread","seeded whole grain bread","seeded wholemeal bread"]),
 record(174289,"Hummus, commercial",{kcal:237,protein:7.78,carbs:15,fat:17.82,fiber:5.5,sugar:.62,potassium:312,sodium:426},"SR Legacy; commercial hummus equivalent",["hummus","houmous"]),
 record(171329,"Spices, paprika",{kcal:282,protein:14.14,carbs:54,fat:12.89,fiber:34.9,iron:21.1,vitaminA:2460,magnesium:178,phosphorus:314,sodium:68,copper:.713,manganese:1.59,calcium:229,potassium:2280,zinc:4.33,selenium:6.3,b3:10.1,b5:2.51,b6:2.14,folate:49,monounsaturated:1.7,polyunsaturated:7.77},"SR Legacy",["paprika","paprika powder","ground paprika"]),
 record(174272,"Tempeh",{kcal:192,protein:20.3,carbs:7.6,fat:10.8},"SR Legacy; plain tempeh equivalent",["tempeh","smoked tempeh"]),
 {id:"manufacturer:better-nature-smoky-tempeh",name:"Better Nature Smoky Tempeh",source:"Manufacturer label",url:"https://www.betternaturetempeh.co/product/smoky-tempeh",basis:"g",nutrients:{kcal:168,fat:7.8,saturated:1.7,carbs:2.2,sugar:.1,fiber:6.2,protein:20,sodium:260,calcium:120,iron:2.1,phosphorus:179},aliases:["better nature smoke tempeh","better nature smoked tempeh","better nature smoky tempeh"],portionChoices:[{label:"Whole package",amount:220,unit:"g"}],detail:"Published label; check current package weight (220 g reference)"},
 {id:"manufacturer:organico-vegan-pesto",name:"Organico Organic Vegan Green Pesto",source:"Manufacturer label",url:"https://www.organicorealfoods.com/products/organico-basil-pesto",basis:"g",nutrients:{kcal:466,fat:49,saturated:7.8,carbs:2.9,sugar:2.3,fiber:2.3,protein:2.1,sodium:1120},aliases:["vegan green pesto","vegan basil pesto"],detail:"Example dairy-free pesto, not necessarily your brand"},
 label(2389070,"365 Meatless plant-based burger patties",113,{kcal:210,protein:20,carbs:6,fat:13,fiber:1,sugar:0,saturated:1,sodium:350,calcium:50,iron:5.3,potassium:210,cholesterol:0},["plant based burger patty","plant-based burger patty","plant-based Beyond-style patty"]),
 record(2707473,"Veggie burger patty, no bun",{kcal:177,protein:15.7,carbs:14.3,fat:6.3,fiber:4.9,sugar:1.1,saturated:1.4,sodium:569,calcium:136,iron:2.4,magnesium:56,phosphorus:206,potassium:333,zinc:1.3,copper:.2,selenium:22.6,vitaminC:4.5,b1:2.6,b2:.24,b3:3.8,b6:.3,monounsaturated:1.8,polyunsaturated:2,choline:19.4},"FNDDS 2021–23; generic vegetarian patty, not a vegan formulation",["veggie burger patty"]),
 record(172796,"Rolls, hamburger or hotdog, plain",{kcal:279,protein:9.77,carbs:50.12,fat:3.91,fiber:1.8,sugar:7.3,saturated:.8,sodium:494,calcium:144,iron:3.43,magnesium:23,phosphorus:101,potassium:122,zinc:.73,copper:.109,manganese:.512,selenium:27.2,b1:.543,b2:.297,b3:4.18,b5:.555,b6:.063,vitaminC:1.3,vitaminE:.27,vitaminK:4.8,choline:14.6},"SR Legacy; plain roll equivalent, not the exact sesame bun",["sesame burger bun","hamburger bun sesame","hamburger bun","burger bun"]),
 label(2642579,"365 Cheddar-style plant-based cheese alternative",23,{kcal:70,protein:0,carbs:5,fat:5,fiber:0,sugar:0,saturated:5,sodium:240,calcium:0,iron:0,potassium:0,vitaminD:0,cholesterol:0},["vegan cheese","vegan cheese alternative"]),
 record(169248,"Lettuce, iceberg, raw",{kcal:14,protein:.9,carbs:2.97,fat:.14,fiber:1.2,sugar:1.97,calcium:18,magnesium:7,phosphorus:20,potassium:141,sodium:10,zinc:.15,copper:.025,manganese:.125,selenium:.1,vitaminC:2.8,vitaminE:.18,vitaminK:24.1,b1:.041,b2:.025,b3:.123,b5:.091,b6:.042,folate:29,b12:0,vitaminD:0,cholesterol:0},"SR Legacy",["lettuce","lettuce raw","iceberg lettuce"]),
 record(170457,"Tomatoes, red, ripe, raw",{kcal:18,protein:.88,carbs:3.89,fat:.2,fiber:1.2,sugar:2.63,saturated:.028,monounsaturated:.031,polyunsaturated:.083,iron:.27,calcium:10,potassium:237,zinc:.17,selenium:0,vitaminA:42,vitaminC:13.7,vitaminE:.54,b3:.594,b5:.089,b6:.08,folate:15,b12:0,choline:6.7,cholesterol:0},"SR Legacy",["tomato","tomatoes","tomatoes raw"]),
 record(170000,"Onions, raw",{kcal:40,protein:1.1,carbs:9.34,fat:.1,fiber:1.7,sugar:4.24,iron:.21,calcium:23,potassium:146,zinc:.17,selenium:.5,vitaminC:7.4,vitaminE:.02,vitaminK:.4,b1:.046,b2:.027,b3:.116,b5:.123,b6:.12,folate:19,choline:6.1,monounsaturated:.013,polyunsaturated:.017},"SR Legacy",["onion","onions","onions raw"]),
 record(169379,"Pickles, cucumber, sour",{calcium:0,potassium:23,zinc:.02,selenium:0,sugar:1.06,b3:0,b5:.038,b6:.009,vitaminD:0},"SR Legacy",["pickles","pickles cucumber","cucumber pickles"]),
 record(168556,"Catsup",{kcal:101,protein:1.04,carbs:27.4,fat:.1,fiber:.3,sugar:21.3,saturated:.014,monounsaturated:.015,polyunsaturated:.041,iron:.35,calcium:15,potassium:281,zinc:.17,selenium:.7,vitaminK:3,b3:1.43,b5:.047,b6:.158,folate:9},"SR Legacy",["ketchup","tomato ketchup"]),
 record(172234,"Mustard, prepared, yellow",{kcal:60,protein:3.74,carbs:5.83,fat:3.34,fiber:4,sugar:.92,saturated:.214,monounsaturated:2.18,polyunsaturated:.774,sodium:1100,calcium:63,iron:1.61,magnesium:48,phosphorus:108,potassium:152,zinc:.64,copper:.074,manganese:.422,selenium:33.5,vitaminA:5,vitaminC:.3,vitaminD:0,vitaminE:.36,b1:.177,b2:.07,b3:.565,b5:.254,b6:.07,folate:7,b12:0,choline:22.4,cholesterol:0},"SR Legacy",["mustard","mustard prepared","yellow mustard"]),
 label(2663817,"Only Plant Based! Mayo",14,{kcal:100,protein:0,carbs:0,fat:11,fiber:0,sugar:0,saturated:1,sodium:80,calcium:0,iron:0,potassium:10,vitaminD:0,cholesterol:0},["vegan mayonnaise","vegan mayo","vegan sandwich sauce"]),
 record(170721,"McDONALD'S, french fries",{kcal:323,protein:3.4,carbs:42.6,fat:15.5,fiber:3.9,sugar:.2,saturated:2.3,sodium:189,calcium:19,iron:.8,magnesium:37,phosphorus:127,potassium:596,zinc:.51,selenium:.4,vitaminA:0,vitaminC:5.6,vitaminE:1.38,vitaminK:16,b1:.18,b2:.037,b3:3.22,b6:.38},"SR Legacy; US restaurant equivalent",["mcdonalds fries equivalent","mcdonalds french fries","french fries"])
];
const normal=s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[^a-z0-9]+/g," ").trim();
export function exactLocalProfile(name,profiles=LOCAL_NUTRITION_PROFILES){const k=normal(name);if(!k)return null;const hits=profiles.filter(p=>p.basis==="g"&&[p.name,...(p.aliases||[])].some(x=>normal(x)===k));return hits.length===1?hits[0]:null;}
export function findLocalProfiles(query){const terms=normal(query).split(" ").filter(Boolean);return terms.length?LOCAL_NUTRITION_PROFILES.filter(p=>terms.every(t=>normal([p.name,...p.aliases].join(" ")).includes(t))):[];}
export function hydrateIngredientRows(rows,profiles={}){
 const stored=Object.values(profiles).filter(p=>p?.basis==="g"&&p.nutrients&&Object.keys(p.nutrients).length);
 return rows.map(row=>{
  if(row.unit!=="g"||!row.name?.trim())return row;
  const curated=exactLocalProfile(row.lookupQuery||row.name)||exactLocalProfile(row.name);
  const known=stored.filter(p=>[p.name,...(p.aliases||[])].some(x=>normal(x)===normal(row.name)));
  const primary=row.profile||(known.length===1?known[0]:curated);
  if(!primary)return row;
  // A branded pea-protein patty can use a generic veggie patty only for
  // selected missing minerals. Do not transfer its fortification or animal-
  // derived nutrient values. Never overwrite label values.
  let fallback=row.equivalentProfile;
  if(!fallback&&curated?.sourceId==="2389070"&&primary.sourceId==="2389070"){
   const generic=LOCAL_NUTRITION_PROFILES.find(p=>p.sourceId==="2707473");
   fallback={...generic,nutrients:Object.fromEntries(["magnesium","phosphorus","zinc","copper","selenium"].filter(k=>Number.isFinite(generic.nutrients[k])).map(k=>[k,generic.nutrients[k]])),detail:"Generic vegetarian patty mineral equivalent only"};
  }
  return {...row,profile:primary,...(!row.profile?{matchQuality:"equivalent"}:{}),...(fallback?{equivalentProfile:fallback}:{})};
 });
}
export const UK_FRIES_PORTIONS=[["Small",80],["Medium",114],["Large",150]];
const UK_FRIES_PER_100={kcal:296,protein:3,carbs:37,fat:15,saturated:1.3,sugar:.5,fiber:3.2,sodium:200};
export const UK_FRIES_MODELS=UK_FRIES_PORTIONS.map(([size,g])=>({id:"mcd-uk-fries-"+size.toLowerCase(),name:"McDonald's UK Fries · "+size,aliases:["mcdonalds fries","mcdonalds chips","mcdonalds french fries","fries "+size.toLowerCase(),"chips "+size.toLowerCase()],icon:"chips",sourceUrl:"https://www.mcdonalds.com/gb/en-gb/help/faq/how-much-do-small--medium-and-large-fries-weigh.html",reference:{values:Object.fromEntries(Object.entries(UK_FRIES_PER_100).map(([k,v])=>[k,v*g/100])),weight:g,quality:"published",source:"McDonald's UK published nutrition (available carbs) × approximate official portion weight",url:"https://www.mcdonalds.com/gb/en-gb/help/faq/what-is-the-nutritional-value-of-your-fries-per-g-please.html"},rows:[["McDonald's fries (US equivalent)",g,"mcdonalds fries equivalent"]]}));
