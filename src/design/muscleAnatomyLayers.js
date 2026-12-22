// Original simplified vector projections. Not an atlas or exact muscle boundaries.
// Each coordinate represents the left half of a 150 x 326 frontal/posterior diagram.
// Deep structures are projected as if overlying tissue is removed. Some overlap
// anatomically; list view retains all mapped heads, even those not drawn.
export const MUSCLE_LAYERS={
 front:{
 outer:[
 ["deltFront","M43 41 C32 35 25 41 23 54 Q25 61 29 65 Q34 57 40 54Z"],["deltSide","M24 53 29 64 25 77 21 66Z"],
 ["pecClav","M44 43 Q57 40 72 46 L72 55 Q56 52 39 61 L41 53Z"],["pecStern","M39 61 Q55 53 72 56 L73 76 Q61 81 48 74 L38 65Z"],
 ["biLong","M26 69 C30 65 33 69 33 81 Q35 93 26 105 L24 110 Q20 106 20 98 Q20 82 26 69Z"],["biShort","M33 65 Q39 65 39 74 Q38 91 32 101 L26 109 30 95 Q34 83 33 65Z"],
 ["brachioradialis","M18 108 25 116 15 142 12 136Z"],["wristFlex","M27 116 33 110 25 147 16 151Z"],
 ["rectus","M61 80 73 79 73 133 61 129Z"],["oblique","M43 91 59 83 59 130 47 136 40 118Z"],["serratus","M42 69 57 78 43 91Z"],
 ["sartorius","M41 144 46 145 68 201 67 219 61 203Z"],["rectFem","M51 154 Q55 149 60 154 C63 166 65 187 64 204 Q62 217 56 229 Q50 217 48 205 C47 183 48 167 51 154Z"],
 ["vastLat","M40 155 Q44 151 49 156 C44 174 43 190 47 205 L54 230 Q44 232 40 224 Q34 208 36 190 Q35 171 40 155Z"],["vastMed","M62 164 Q70 178 70 196 Q70 217 60 233 L56 225 Q65 208 65 196Z"],
 ["addLong","M66 151 73 151 73 188 69 181Z"],["gracilis","M73 190 73 216 68 228 70 210Z"],
 ["tibAnt","M51 242 60 240 63 260 57 299 48 301 51 270Z"],["gastMed","M55 235 Q63 234 67 244 Q70 260 64 275 L57 298 53 288 Q58 270 57 259Z"]
 ],
 deep:[
 ["pecMinor","M47 48 52 56 70 76 51 73 44 62Z"],
 ["subscap","M29 47 42 44 42 60 32 68 25 57Z"],
 ["brachialis","M27 68 39 72 35 103 24 110 20 101Z"],
 ["grip","M15 110 32 111 24 148 15 153 12 137Z"],
 ["internalOblique","M43 83 57 83 60 125 48 135 40 116Z"],
 ["transverse","M59 80 73 82 73 132 61 128Z"],
 ["iliopsoas","M51 113 60 114 72 139 60 155 48 137Z"],
 ["addBrevis","M64 149 73 145 73 172 69 181Z"],
 ["vastInt","M41 155 Q56 149 64 160 L66 207 56 232 43 228 37 200Z"],
 ["soleus","M42 241 59 239 64 266 57 302 45 299Z"]
 ]},
 back:{
 outer:[
 ["trapUpper","M52 39 Q63 35 73 26 L73 49 Q63 48 54 52 L44 45 Q49 42 52 39Z"],["trapMiddle","M54 52 Q63 48 73 50 L73 72 Q65 67 49 62Z"],["trapLower","M49 63 Q61 68 73 74 L73 105 Q64 95 60 84Z"],
 ["deltRear","M42 39 C32 35 24 41 21 54 Q22 62 28 70 Q34 58 42 54 L46 44Z"],["lats","M40 62 C45 62 49 68 54 75 C59 85 68 91 73 98 L73 132 C64 132 56 125 48 116 C41 106 40 95 42 86 C44 77 43 71 37 68 Z"],
 ["triLong","M34 65 Q42 65 39 77 Q38 94 31 104 L28 111 28 101 Q31 83 34 65Z"],["triLateral","M25 68 Q31 62 33 68 Q32 85 27 101 L25 109 Q19 104 19 96 Q19 80 25 68Z"],
 ["wristExt","M18 107 27 113 33 110 25 147 14 153 11 137Z"],
 ["erectors","M52 83 Q57 80 60 87 Q65 108 64 127 L56 135 Q50 122 49 111Z"],["gluteMed","M43 133 63 129 73 138 55 149 41 146Z"],
 ["gluteMax","M40 147 Q54 143 73 140 L73 165 Q67 175 54 173 Q41 170 38 160Z"],
 ["bfLong","M40 169 Q46 170 51 175 C54 185 55 201 52 212 L48 231 Q43 231 40 222 Q35 204 37 190Z"],
 ["semiT","M53 175 Q60 171 63 175 C66 186 65 202 62 215 L60 233 54 229 Q55 214 54 203Z"],
 ["semiM","M64 174 72 170 72 201 67 223 64 210Z"],
 ["gastLat","M44 241 Q48 233 53 235 Q58 248 54 266 Q52 278 49 290 Q42 278 41 263 Q41 249 44 241Z"],
 ["gastMed","M55 235 67 244 66 270 57 298 51 290 57 265Z"]
 ],
 deep:[
 ["supra","M45 39 65 43 65 51 47 52 39 47Z"],
 ["infra","M44 53 Q55 50 65 54 L59 69 Q50 75 42 69 L36 62Z"],["teresMinor","M43 70 Q50 72 59 69 L56 77 Q49 79 42 76Z"],["teresMajor","M42 77 Q49 78 58 75 L54 84 Q45 86 36 70 L39 67Z"],
 ["rhomboids","M64 46 Q68 47 73 46 L73 80 Q67 76 59 70 L61 60Z"],
 ["erectors","M51 83 59 83 64 127 56 135 48 117Z"],
 ["multifidus","M65 82 73 80 73 133 65 133 62 113Z"],
 ["triMedial","M26 71 39 72 35 103 25 109 20 98Z"],
 ["gluteMin","M43 133 63 130 72 142 56 159 40 150Z"],
 ["addMagnus","M66 150 73 147 73 205 66 226 61 194Z"],
 ["bfShort","M41 177 52 178 55 211 47 230 41 225Z"],
 ["semiM","M54 171 63 169 65 209 58 232 51 225Z"],
 ["soleus","M43 241 Q56 234 65 243 L65 266 57 302 46 300 41 269Z"]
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
