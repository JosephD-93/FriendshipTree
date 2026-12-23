// Original simplified vector projections. Not an atlas or exact muscle boundaries.
// Each coordinate represents the left half of a 150 x 326 frontal/posterior diagram.
// Deep structures are projected as if overlying tissue is removed. Some overlap
// anatomically; list view retains all mapped heads, even those not drawn.
export const MUSCLE_LAYERS={
 front:{
 outer:[
 ["deltFront","M42 42 Q35 36 28 41 C22 44 19 52 22 59 L27 70 Q32 65 35 58 Q37 49 42 42Z"],["deltSide","M22 49 Q18 56 20 64 L26 76 Q29 68 28 60Z"],
 ["pecClav","M72 44 C60 40 47 41 40 47 Q35 54 33 62 Q34 65 38 64 C49 58 61 53 72 54 Q74 50 72 44Z"],["pecStern","M72 55 C60 54 48 57 37 62 Q32 65 34 68 C43 74 53 80 63 79 Q71 78 73 70 Q74 62 72 55Z"],
 ["biLong","M28 68 Q33 65 34 76 C35 88 30 99 25 106 L24 111 Q19 105 19 98 C19 84 23 74 28 68Z"],["biShort","M35 65 Q40 64 40 75 C38 90 34 101 26 109 L28 100 Q34 84 35 65Z"],
 ["brachioradialis","M19 107 Q23 110 26 115 C21 126 18 139 15 148 L12 138 Q13 121 19 107Z"],["wristFlex","M28 111 Q31 109 34 110 C31 124 25 136 21 146 L17 151 Q19 130 28 111Z"],
 ["rectus","M61 79 Q67 78 73 80 L73 129 Q71 135 67 136 L61 128 Q59 106 61 79Z"],["oblique","M43 91 Q52 88 59 83 L59 126 Q54 134 46 137 Q40 127 40 118 Q40 102 43 91Z"],["serratus","M42 70 Q50 75 57 77 L50 83 54 85 47 90 50 93 42 98 Q39 85 42 70Z"],
 ["sartorius","M40 144 Q44 140 47 147 C53 165 58 187 67 210 L66 225 Q61 213 56 200 C50 182 45 162 40 144Z"],["rectFem","M51 154 Q55 149 60 154 C63 166 65 187 64 204 Q62 217 56 229 Q50 217 48 205 C47 183 48 167 51 154Z"],
 ["vastLat","M40 155 Q45 150 49 156 C43 176 43 194 48 211 Q52 223 53 230 C42 233 38 223 36 208 Q32 181 40 155Z"],["vastMed","M62 165 C68 177 72 192 70 205 Q68 222 60 232 Q55 230 56 225 C63 213 66 196 62 165Z"],
 ["addLong","M65 150 Q69 147 73 151 L73 187 Q69 182 66 173Z"],["gracilis","M73 185 Q73 209 70 225 L67 231 Q69 211 69 194Z"],
 ["tibAnt","M50 242 Q57 237 61 243 Q64 256 60 274 L55 296 48 301 Q51 282 50 268 Q47 253 50 242Z"],["gastMed","M63 241 Q68 246 69 257 Q67 277 61 293 L59 296 Q62 270 62 258Z"]
 ],
 deep:[
 ["pecMinor","M47 47 Q50 48 52 55 L68 75 Q59 78 51 71 Q44 62 47 47Z"],
 ["subscap","M28 47 Q35 42 44 45 L41 59 Q37 65 32 68 Q26 58 28 47Z"],
 ["brachialis","M27 68 Q37 66 40 75 C37 91 33 104 26 110 Q20 107 20 98 Q21 80 27 68Z"],
 ["grip","M15 110 32 111 24 148 15 153 12 137Z"],
 ["internalOblique","M43 83 Q52 80 57 84 L60 125 Q53 132 48 135 Q39 127 40 116Z"],
 ["transverse","M59 80 Q66 77 73 82 L73 132 Q66 133 61 128Z"],
 ["iliopsoas","M51 113 Q57 109 60 114 Q62 127 72 139 L60 155 Q51 148 48 137Z"],
 ["addBrevis","M64 149 73 145 73 172 69 181Z"],
 ["vastInt","M41 155 Q56 149 64 160 L66 207 56 232 43 228 37 200Z"],
 ["soleus","M43 242 Q55 234 65 243 Q69 256 65 270 L57 302 46 300 Q43 285 41 269 Q39 252 43 242Z"]
 ]},
 back:{
 outer:[
 ["trapUpper","M52 39 Q63 35 73 26 L73 49 Q63 48 54 52 L44 45 Q49 42 52 39Z"],["trapMiddle","M54 52 Q63 48 73 50 L73 72 Q65 67 49 62Z"],["trapLower","M49 63 Q61 68 73 74 L73 105 Q64 95 60 84Z"],
 ["deltRear","M42 39 C32 35 24 41 21 54 Q22 62 28 70 Q34 58 42 54 L46 44Z"],["lats","M40 63 Q45 66 49 73 C55 88 64 94 73 98 L73 130 Q65 133 56 125 Q43 114 42 98 C41 87 46 79 41 73 L35 68Z"],
 ["triLong","M34 65 Q42 65 39 77 Q38 94 31 104 L28 111 28 101 Q31 83 34 65Z"],["triLateral","M25 68 Q31 62 33 68 Q32 85 27 101 L25 109 Q19 104 19 96 Q19 80 25 68Z"],
 ["wristExt","M18 107 27 113 33 110 25 147 14 153 11 137Z"],
 ["erectors","M52 83 Q57 80 60 87 Q65 108 64 127 L56 135 Q50 122 49 111Z"],["gluteMed","M42 133 Q56 127 69 134 L73 140 Q62 140 54 150 Q47 151 41 146Z"],
 ["gluteMax","M41 147 C50 146 59 140 73 141 L73 164 Q68 174 57 175 C47 174 39 168 38 160Z"],
 ["bfLong","M40 169 Q46 170 51 175 C54 185 55 201 52 212 L48 231 Q43 231 40 222 Q35 204 37 190Z"],
 ["semiT","M53 175 Q60 171 63 175 C66 186 65 202 62 215 L60 233 54 229 Q55 214 54 203Z"],
 ["semiM","M64 174 72 170 72 201 67 223 64 210Z"],
 ["gastLat","M44 241 Q49 234 53 238 C57 248 55 261 52 274 L49 290 Q44 284 42 273 Q38 254 44 241Z"],
 ["gastMed","M56 236 Q62 233 66 243 C71 257 67 274 60 285 L56 296 Q54 289 55 281 C59 266 56 253 56 236Z"]
 ],
 deep:[
 ["supra","M44 40 Q55 36 65 43 L65 51 Q55 49 46 52 L39 47Z"],
 ["infra","M44 53 Q55 50 65 54 L59 69 Q50 75 42 69 L36 62Z"],["teresMinor","M43 70 Q50 72 59 69 L56 77 Q49 79 42 76Z"],["teresMajor","M43 77 Q49 79 58 75 Q58 81 54 84 Q47 86 40 76 L36 70 39 67Z"],
 ["rhomboids","M64 46 Q68 47 73 46 L73 80 Q67 76 59 70 L61 60Z"],
 ["erectors","M51 83 59 83 64 127 56 135 48 117Z"],
 ["multifidus","M65 82 Q70 78 73 80 L73 133 65 133 Q61 114 65 82Z"],
 ["triMedial","M26 71 39 72 35 103 25 109 20 98Z"],
 ["gluteMin","M43 133 63 130 72 142 56 159 40 150Z"],
 ["addMagnus","M66 150 73 147 73 205 66 226 61 194Z"],
 ["bfShort","M41 177 52 178 55 211 47 230 41 225Z"],
 ["semiM","M54 171 63 169 65 209 58 232 51 225Z"],
 ["soleus","M43 242 Q55 234 65 243 Q69 256 65 270 L57 302 46 300 Q43 285 41 269 Q39 252 43 242Z"]
 ]}
};

// Original schematic attachment markers. Text describes actual anatomical sites;
// the markers locate approximate projected regions, not palpable landmarks.
export const ANATOMY_ATTACHMENTS={
 lats:{side:"back",layer:"outer",origin:"Lower thoracic spinous processes, thoracolumbar fascia, iliac crest and lower ribs.",insertion:"Floor of the intertubercular groove of the humerus.",o:[[71,99],[71,130],[49,121]],i:[[37,68]],fibres:["M70 102 Q55 90 39 68","M70 114 Q53 102 40 70","M70 126 Q52 113 41 73"]},
 teresMajor:{side:"back",layer:"deep",origin:"Inferior angle and lower lateral border of the scapula.",insertion:"Medial lip of the intertubercular groove of the humerus.",o:[[54,82]],i:[[37,69]],fibres:["M54 81 Q46 78 39 70"]},
 trapUpper:{side:"back",layer:"outer",origin:"Occiput and nuchal ligament.",insertion:"Lateral clavicle.",o:[[72,30]],i:[[48,45]],fibres:["M72 32 Q60 39 50 45"]},
 trapMiddle:{side:"back",layer:"outer",origin:"Lower cervical and upper thoracic spinous processes.",insertion:"Acromion and scapular spine.",o:[[72,58]],i:[[50,60]],fibres:["M71 57 L52 60"]},
 trapLower:{side:"back",layer:"outer",origin:"Lower thoracic spinous processes.",insertion:"Medial end of scapular spine.",o:[[72,102]],i:[[50,65]],fibres:["M71 98 Q65 79 52 66"]},
 deltRear:{side:"back",layer:"outer",origin:"Spine of scapula.",insertion:"Deltoid tuberosity of humerus.",o:[[42,42]],i:[[28,67]],fibres:["M40 44 Q32 51 28 65"]},
 infra:{side:"back",layer:"deep",origin:"Infraspinous fossa of scapula.",insertion:"Middle facet of greater tubercle of humerus.",o:[[58,61]],i:[[36,62]],fibres:["M60 57 Q48 57 38 62","M57 66 L39 63"]},
 pecClav:{side:"front",layer:"outer",origin:"Medial half of clavicle.",insertion:"Lateral lip of intertubercular groove of humerus.",o:[[69,47]],i:[[39,61]],fibres:["M69 47 Q53 48 41 59"]},
 pecStern:{side:"front",layer:"outer",origin:"Sternum and upper costal cartilages.",insertion:"Lateral lip of intertubercular groove of humerus.",o:[[72,63],[71,74]],i:[[39,63]],fibres:["M70 61 Q52 58 41 62","M70 74 Q52 73 41 63"]},
 biLong:{side:"front",layer:"outer",origin:"Supraglenoid tubercle of scapula.",insertion:"Radial tuberosity and bicipital aponeurosis.",o:[[31,65]],i:[[24,109]],fibres:["M29 73 Q28 92 25 106"]},
 biShort:{side:"front",layer:"outer",origin:"Coracoid process of scapula.",insertion:"Radial tuberosity and bicipital aponeurosis.",o:[[37,65]],i:[[26,109]],fibres:["M36 72 Q35 91 28 104"]},
 rectFem:{side:"front",layer:"outer",origin:"Anterior inferior iliac spine and ilium above acetabulum.",insertion:"Patella via quadriceps tendon; tibial tuberosity via patellar ligament.",o:[[55,153]],i:[[56,229]],fibres:["M55 158 Q58 192 56 223"]},
 bfLong:{side:"back",layer:"outer",origin:"Ischial tuberosity.",insertion:"Head of fibula.",o:[[47,172]],i:[[48,231]],fibres:["M46 176 Q50 200 48 225"]},
 gluteMax:{side:"back",layer:"outer",origin:"Posterior ilium, sacrum and coccyx.",insertion:"Iliotibial tract and gluteal tuberosity of femur.",o:[[71,143],[71,160]],i:[[39,160]],fibres:["M70 145 Q54 150 41 159","M69 158 Q53 166 41 161"]}
};

// Hand-drawn projected fibres/fascicle contours, not quantitative fibre maps.
// Existing attachment lines are still available as a separate selected overlay.
export const ANATOMY_FIBRES={
 pecClav:["M70 45 Q55 44 39 59","M70 48 Q55 48 39 60","M70 52 Q54 51 39 61"],
 pecStern:["M71 58 Q56 55 39 64","M71 62 Q56 60 39 65","M71 66 Q57 65 39 65","M69 71 Q54 72 40 66","M65 75 Q51 75 41 67"],
 deltFront:["M29 41 Q28 53 27 68","M33 41 Q33 53 28 67","M38 43 Q35 56 28 67"],
 deltRear:["M40 41 Q33 53 28 67","M35 40 Q29 52 28 67"],
 biLong:["M29 70 Q24 88 25 105","M31 73 Q29 93 25 105"],
 biShort:["M36 68 Q35 91 27 106"],
 brachioradialis:["M20 111 Q19 127 15 146"],
 wristFlex:["M30 114 Q25 131 18 147","M27 117 Q23 134 17 147"],
 rectus:["M60 91 Q67 93 74 91","M60 104 Q67 106 74 104","M60 117 Q67 119 74 117","M66 80 L66 91 M66 94 L66 104 M66 107 L66 117 M66 120 L66 132"],
 oblique:["M41 94 Q48 103 59 108","M40 101 Q48 112 59 118","M41 111 Q47 122 57 129"],
 serratus:["M43 76 L52 80 M43 84 L50 87 M43 92 L47 93"],
 lats:["M70 100 Q55 88 39 68","M71 108 Q54 98 40 70","M70 118 Q51 107 41 72","M69 129 Q48 118 42 76"],
 trapUpper:["M72 31 Q60 39 50 46","M72 40 Q60 43 51 47"],
 trapMiddle:["M72 54 Q60 54 51 59","M72 62 Q60 61 51 61"],
 trapLower:["M72 99 Q66 80 52 65","M72 87 Q65 75 53 65"],
 infra:["M63 54 Q51 54 38 62","M59 65 Q47 65 38 62"],
 teresMajor:["M54 82 Q47 79 39 70"],
 triLong:["M36 69 Q34 90 29 108"],
 triLateral:["M27 70 Q23 90 25 105"],
 erectors:["M55 86 Q58 108 56 131","M59 91 Q63 112 60 130"],
 gluteMax:["M71 144 Q55 148 40 158","M71 151 Q56 155 40 160","M71 160 Q56 166 44 165"],
 rectFem:["M55 157 Q51 185 56 226","M58 157 Q62 186 56 226"],
 vastLat:["M41 158 Q37 190 51 228","M45 159 Q42 193 51 226"],
 vastMed:["M66 181 Q69 207 59 228","M64 195 Q65 211 58 228"],
 bfLong:["M44 174 Q46 203 48 228","M48 177 Q50 204 48 228"],
 semiT:["M58 176 Q61 205 59 230"],
 gastMed:["M59 239 Q65 260 57 286","M62 241 Q66 260 58 281"],
 gastLat:["M48 240 Q44 261 49 282","M51 241 Q51 264 49 281"],
 tibAnt:["M54 243 Q55 267 52 295"]
};
export const ANATOMY_TENDONS={
 front:["M36 59 Q40 60 39 64 L32 72 30 72 Q31 64 36 59Z","M36 65 Q40 66 38 70 L33 77 30 76 Q31 70 36 65Z","M26 67 Q29 66 31 69 L29 79 27 82 25 76Z","M26 103 Q24 111 23 117 L27 116 30 103Z","M53 224 Q56 229 60 226 L61 236 Q56 241 51 236Z","M51 293 L49 305 53 305 57 293Z"],
 back:["M36 66 Q39 65 42 70 L33 77 31 75 Q32 70 36 66Z","M27 67 Q30 65 32 69 L29 80 27 81Z","M48 225 Q48 232 45 238 L48 239 52 227Z","M56 226 L55 237 59 239 62 227Z","M50 284 Q54 290 58 283 L55 305 50 305Z"]
};

// Additional attachment sites from standard gross anatomy. Markers remain
// illustrative projected sites, including attachments hidden beneath other tissue.
// https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs
// https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs
// https://teachmeanatomy.info/upper-limb/muscles/upper-arm/
// https://teachmeanatomy.info/lower-limb/muscles/leg/posterior-compartment/
const site=(side,layer,origin,insertion,o,i,fibres)=>({side,layer,origin,insertion,o,i,fibres});
Object.assign(ANATOMY_ATTACHMENTS,{
 deltFront:site("front","outer","Lateral third of clavicle.","Deltoid tuberosity of humerus.",[[40,43]],[[28,69]],ANATOMY_FIBRES.deltFront),
 deltSide:site("front","outer","Acromion of scapula.","Deltoid tuberosity of humerus.",[[26,43]],[[27,69]],["M25 49 Q21 59 26 72"]),
 pecMinor:site("front","deep","Anterior surfaces of ribs near their costal cartilages, typically ribs 3–5.","Coracoid process of scapula.",[[60,70],[65,75]],[[43,48]],["M65 74 Q53 65 46 49","M58 70 Q49 60 46 49"]),
 supra:site("back","deep","Supraspinous fossa of scapula.","Superior facet of greater tubercle of humerus.",[[61,44]],[[37,48]],["M62 45 Q49 43 40 48"]),
 subscap:site("front","deep","Subscapular fossa on anterior surface of scapula.","Lesser tubercle of humerus.",[[43,48],[41,59]],[[29,56]],["M42 48 Q36 51 30 56","M40 59 Q35 60 30 56"]),
 teresMinor:site("back","deep","Lateral border of scapula.","Inferior facet of greater tubercle of humerus.",[[56,73]],[[38,63]],["M55 74 Q46 73 40 65"]),
 rhomboids:site("back","deep","Lower cervical and upper thoracic spinous processes.","Medial border of scapula.",[[72,47],[72,70]],[[60,64]],["M71 50 L62 59","M71 64 L62 68"]),
 brachialis:site("front","deep","Distal half of anterior humerus.","Ulnar tuberosity and coronoid process.",[[30,77]],[[25,112]],["M30 73 Q32 92 25 109"]),
 brachioradialis:site("front","outer","Lateral supracondylar ridge of humerus.","Distal radius near styloid process.",[[24,104]],[[15,149]],ANATOMY_FIBRES.brachioradialis),
 triLong:site("back","outer","Infraglenoid tubercle of scapula.","Olecranon of ulna via common triceps tendon.",[[38,65]],[[26,114]],ANATOMY_FIBRES.triLong),
 triLateral:site("back","outer","Posterior humerus above radial groove.","Olecranon of ulna via common triceps tendon.",[[28,69]],[[26,114]],ANATOMY_FIBRES.triLateral),
 triMedial:site("back","deep","Posterior humerus below radial groove.","Olecranon of ulna via common triceps tendon.",[[33,82]],[[26,114]],["M32 79 Q30 98 26 109"]),
 rectus:site("front","outer","Pubic crest and pubic symphysis.","Xiphoid process and fifth to seventh costal cartilages.",[[67,134]],[[67,78]],["M65 130 L65 81","M70 130 L70 81"]),
 serratus:site("front","outer","Outer surfaces of upper ribs.","Anterior aspect of medial scapular border (hidden from front).",[[44,78],[44,87],[44,94]],[[53,65]],ANATOMY_FIBRES.serratus),
 gluteMed:site("back","outer","Outer ilium between anterior and posterior gluteal lines.","Lateral surface of greater trochanter.",[[48,135],[62,132]],[[40,150]],["M62 134 Q49 140 42 148","M52 134 L42 148"]),
 gluteMin:site("back","deep","Outer ilium between anterior and inferior gluteal lines.","Anterior surface of greater trochanter.",[[53,135],[65,139]],[[41,152]],["M65 140 Q52 144 42 152"]),
 vastLat:site("front","outer","Greater trochanter and lateral linea aspera of femur.","Patella via quadriceps tendon; tibial tuberosity via patellar ligament.",[[42,155],[42,181]],[[56,236]],ANATOMY_FIBRES.vastLat),
 vastMed:site("front","outer","Intertrochanteric line and medial linea aspera of femur.","Patella via quadriceps tendon; tibial tuberosity via patellar ligament.",[[64,171],[67,191]],[[56,236]],ANATOMY_FIBRES.vastMed),
 vastInt:site("front","deep","Anterior and lateral surfaces of femoral shaft.","Patella via quadriceps tendon; tibial tuberosity via patellar ligament.",[[53,160],[55,179]],[[56,236]],["M53 158 Q54 192 56 228","M58 160 Q59 197 56 228"]),
 semiT:site("back","outer","Ischial tuberosity.","Upper medial tibia at pes anserinus.",[[57,174]],[[65,240]],ANATOMY_FIBRES.semiT),
 semiM:site("back","outer","Ischial tuberosity.","Posterior medial tibial condyle.",[[66,174]],[[65,235]],["M68 175 Q69 201 65 221"]),
 bfShort:site("back","deep","Lateral lip of linea aspera and lateral supracondylar line of femur.","Head of fibula.",[[47,182],[48,199]],[[48,238]],["M47 182 Q51 207 48 229"]),
 gastMed:site("back","outer","Posterior femur above medial condyle.","Calcaneus via Achilles tendon.",[[62,235]],[[54,305]],ANATOMY_FIBRES.gastMed),
 gastLat:site("back","outer","Posterior femur above lateral condyle.","Calcaneus via Achilles tendon.",[[45,235]],[[54,305]],ANATOMY_FIBRES.gastLat),
 soleus:site("back","deep","Posterior proximal fibula and soleal line of tibia.","Calcaneus via Achilles tendon.",[[45,247],[63,245]],[[54,305]],["M46 247 Q48 275 54 296","M61 248 Q62 277 55 296"]),
 tibAnt:site("front","outer","Lateral tibial condyle and upper lateral tibia, interosseous membrane.","Medial cuneiform and base of first metatarsal.",[[53,242]],[[53,308]],ANATOMY_FIBRES.tibAnt),
 sartorius:site("front","outer","Anterior superior iliac spine.","Upper medial tibia at pes anserinus.",[[42,144]],[[65,240]],["M43 145 Q54 180 65 223"]),
 addLong:site("front","outer","Body of pubis.","Middle third of linea aspera of femur.",[[71,151]],[[65,183]],["M71 152 L66 181"]),
 gracilis:site("front","outer","Body and inferior ramus of pubis.","Upper medial tibia at pes anserinus.",[[72,150]],[[66,240]],["M71 188 L69 226"])
});
// Shared regional zooms use the same vector paths, no altered anatomy or scores.
// Full view remains default; zooming is an optional display operation.
export const ANATOMY_VIEWS={
 full:{label:"Full body",viewBox:"0 0 150 326"},
 upper:{label:"Upper body",viewBox:"0 22 150 140"},
 lower:{label:"Lower body",viewBox:"22 128 106 198"},
 torso:{label:"Torso",viewBox:"22 26 106 119"},
 arms:{label:"Arms & shoulders",viewBox:"0 30 150 132"},
 hips:{label:"Hips & thighs",viewBox:"26 125 98 120"},
 calves:{label:"Lower legs",viewBox:"29 224 92 100"}
};
const groupView={chest:"torso",back:"torso",shoulders:"arms",biceps:"arms",triceps:"arms",forearms:"arms",core:"torso",glutes:"hips",quads:"hips",hamstrings:"hips",adductors:"hips",hipFlexors:"hips",calves:"calves",shin:"calves"};
export function anatomyViewForGroup(id){return groupView[id]||"full";}

// Remaining catalogue structures, including composite muscle groups.
// Grouped forearm markers are representative, not one shared anatomical origin.
Object.assign(ANATOMY_ATTACHMENTS,{
 erectors:site("back","outer","Common posterior attachment to sacrum, iliac crest and lumbar spinous processes.","Multiple attachments on ribs, vertebral processes and, for longissimus capitis, mastoid process.",[[55,132],[60,129]],[[53,84],[59,89]],ANATOMY_FIBRES.erectors),
 multifidus:site("back","deep","Sacrum and posterior pelvic landmarks; vertebral articular, transverse and mammillary processes.","Spinous processes of vertebrae two to four levels above.",[[69,129],[66,112],[66,94]],[[72,110],[72,93],[72,81]],["M66 128 L72 111","M65 112 L72 95","M65 96 L72 81"]),
 grip:site("front","deep","Finger flexor group: medial humeral epicondyle, radius, ulna and interosseous membrane, depending on muscle.","Middle or distal finger phalanges via separate tendons.",[[23,112],[29,120]],[[16,155]],["M25 114 Q23 135 17 151","M29 117 Q26 137 19 151"]),
 wristFlex:site("front","outer","Wrist flexor group: chiefly medial epicondyle of humerus.","Different carpal and metacarpal attachments; palmar aponeurosis for palmaris longus.",[[30,111]],[[17,151],[20,148]],ANATOMY_FIBRES.wristFlex),
 wristExt:site("back","outer","Wrist extensor group: lateral epicondyle or lateral supracondylar ridge of humerus.","Bases of second, third or fifth metacarpals, depending on muscle.",[[23,108],[29,112]],[[16,151],[21,148]],["M23 111 Q20 130 16 150","M29 113 Q26 133 21 148"]),
 oblique:site("front","outer","External surfaces of ribs 5–12.","Linea alba, pubic tubercle and anterior iliac crest.",[[44,92],[47,99]],[[59,117],[49,135]],ANATOMY_FIBRES.oblique),
 internalOblique:site("front","deep","Thoracolumbar fascia, iliac crest and lateral inguinal ligament.","Lower ribs, linea alba and pubic region via aponeurosis.",[[43,126],[49,133]],[[56,88],[59,106]],["M43 125 Q50 110 56 88","M47 130 Q54 119 59 107"]),
 transverse:site("front","deep","Inner lower costal cartilages, thoracolumbar fascia, iliac crest and inguinal ligament.","Linea alba and pubic region via aponeurosis.",[[60,84],[61,112],[61,128]],[[73,86],[73,111],[73,129]],["M60 88 L73 88","M60 104 L73 104","M61 120 L73 120"]),
 addMagnus:site("back","deep","Adductor part: pubic and ischial rami. Hamstring part: ischial tuberosity.","Linea aspera and medial supracondylar line; hamstring part to adductor tubercle.",[[70,151],[65,164]],[[67,201],[66,226]],["M70 151 Q66 176 67 201","M65 165 Q66 195 66 226"]),
 addBrevis:site("front","deep","Body and inferior ramus of pubis.","Proximal linea aspera and pectineal line of femur.",[[72,149]],[[67,179]],["M72 151 Q69 164 67 178"]),
 iliopsoas:site("front","deep","Psoas major: lower thoracic and lumbar vertebral region. Iliacus: iliac fossa.","Lesser trochanter of femur through a shared distal tendon.",[[55,114],[60,130]],[[60,154]],["M55 114 Q58 135 60 154","M64 132 Q62 145 60 154"])
});
export function anatomyLocation(id){
 const a=ANATOMY_ATTACHMENTS[id];
 if(a)return {side:a.side,layer:a.layer};
 for(const side of ["front","back"])for(const layer of ["outer","deep"])if(MUSCLE_LAYERS[side][layer].some(([h])=>h===id))return {side,layer};
 return null;
}
