// Original simplified vector projections. Not an atlas or exact muscle boundaries.
// Each coordinate represents the left half of a 150 x 326 frontal/posterior diagram.
// Deep structures are projected as if overlying tissue is removed. Some overlap
// anatomically; list view retains all mapped heads, even those not drawn.
export const MUSCLE_LAYERS={
 front:{
 outer:[
 ["deltFront","M42 42 Q35 36 28 41 C22 44 19 52 22 59 L27 70 Q32 65 35 58 Q37 49 42 42Z"],["deltSide","M22 49 Q18 56 20 64 L26 76 Q29 68 28 60Z"],
 ["pecClav","M42 44 C50 40 63 41 73 45 L73 54 C61 52 49 55 38 62 Q37 53 42 44Z"],["pecStern","M73 56 C62 53 50 56 39 62 Q36 65 39 68 C46 75 57 79 67 76 Q72 74 73 69Z"],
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
 front:["M26 103 Q24 111 23 117 L27 116 30 103Z","M53 224 Q56 229 60 226 L61 236 Q56 241 51 236Z","M51 293 L49 305 53 305 57 293Z"],
 back:["M48 225 Q48 232 45 238 L48 239 52 227Z","M56 226 L55 237 59 239 62 227Z","M50 284 Q54 290 58 283 L55 305 50 305Z"]
};
