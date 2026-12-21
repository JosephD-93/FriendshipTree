// USDA nutrient identifiers refer to specific measured chemical forms.
// Do not infer total omega-3 or omega-6 from one fatty acid, or invent
// oxalate/phytate figures when the source does not report them.
export const EXTRA_NUTRIENTS=[
 ["water","Water","g",1051,null],["starch","Starch","g",1009,null],
 ["solubleFiber","Soluble fibre","g",1082,null],["insolubleFiber","Insoluble fibre","g",1084,null],
 ["transFat","Trans fat","g",1257,"trans-fat"],["ala","Omega-3 (ALA)","g",1404,null],["epa","Omega-3 (EPA)","g",1278,null],["dha","Omega-3 (DHA)","g",1272,null],["dpa","Omega-3 (DPA)","g",1280,null],
 ["tryptophan","Tryptophan","g",1210,null],["threonine","Threonine","g",1211,null],["isoleucine","Isoleucine","g",1212,null],["leucine","Leucine","g",1213,null],["lysine","Lysine","g",1214,null],["methionine","Methionine","g",1215,null],["cystine","Cystine","g",1216,null],["phenylalanine","Phenylalanine","g",1217,null],["tyrosine","Tyrosine","g",1218,null],["valine","Valine","g",1219,null],["arginine","Arginine","g",1220,null],["histidine","Histidine","g",1221,null],["alanine","Alanine","g",1222,null],["asparticAcid","Aspartic acid","g",1223,null],["glutamicAcid","Glutamic acid","g",1224,null],["glycine","Glycine","g",1225,null],["proline","Proline","g",1226,null],["serine","Serine","g",1227,null],
 ["oxalate","Oxalate","mg",null,null],["phytate","Phytate","mg",null,null]
];
export const NUTRIENT_GROUPS=[
 ["General",["kcal","water","oxalate","phytate"]],
 ["Carbohydrates",["carbs","fiber","solubleFiber","insolubleFiber","starch","sugar"]],
 ["Fats & fatty acids",["fat","saturated","monounsaturated","polyunsaturated","transFat","ala","epa","dha","dpa","cholesterol"]],
 ["Protein & amino acids",["protein","histidine","isoleucine","leucine","lysine","methionine","phenylalanine","threonine","tryptophan","valine","arginine","alanine","asparticAcid","cystine","glutamicAcid","glycine","proline","serine","tyrosine"]],
 ["Vitamins",["vitaminA","b1","b2","b3","b5","b6","folate","b12","vitaminC","vitaminD","vitaminE","vitaminK","choline"]],
 ["Minerals",["calcium","iron","magnesium","phosphorus","potassium","sodium","zinc","copper","manganese","selenium"]]
];
export const SUB_NUTRIENTS=new Set(["solubleFiber","insolubleFiber","starch","sugar","saturated","monounsaturated","polyunsaturated","transFat","ala","epa","dha","dpa","histidine","isoleucine","leucine","lysine","methionine","phenylalanine","threonine","tryptophan","valine","arginine","alanine","asparticAcid","cystine","glutamicAcid","glycine","proline","serine","tyrosine"]);
export function targetProgress(value,target){if(typeof value!=="number"||!Number.isFinite(value)||value<0||typeof target!=="number"||!Number.isFinite(target)||target<=0)return null;const percent=100*value/target;return {percent,fill:Math.min(100,percent)};}
