// Original simplified vector projections. Not an atlas or exact muscle boundaries.
// Each coordinate represents the left half of a 150 x 326 frontal/posterior diagram.
// Deep structures are projected as if overlying tissue is removed. Some overlap
// anatomically; list view retains all mapped heads, even those not drawn.
export const MUSCLE_LAYERS={
 front:{
 outer:[
 ["deltFront","M43 41 Q31 36 24 53 L29 64 40 57Z"],["deltSide","M24 53 29 64 25 77 21 66Z"],
 ["pecClav","M44 43 Q58 40 73 46 L72 54 43 55Z"],["pecStern","M43 56 72 55 73 76 Q56 80 42 66Z"],
 ["biLong","M26 70 31 64 33 94 24 108 19 99Z"],["biShort","M33 65 39 70 35 98 25 109 33 94Z"],
 ["brachioradialis","M18 108 25 116 15 142 12 136Z"],["wristFlex","M27 116 33 110 25 147 16 151Z"],
 ["rectus","M61 80 73 79 73 133 61 129Z"],["oblique","M43 91 59 83 59 130 47 136 40 118Z"],["serratus","M42 69 57 78 43 91Z"],
 ["sartorius","M41 144 46 145 68 201 67 219 61 203Z"],["rectFem","M51 155 60 154 65 207 56 228 48 205Z"],
 ["vastLat","M40 155 49 156 46 204 54 230 43 228 36 196Z"],["vastMed","M62 164 70 183 70 210 60 233 56 225 66 206Z"],
 ["addLong","M66 151 73 151 73 188 69 181Z"],["gracilis","M73 190 73 216 68 228 70 210Z"],
 ["tibAnt","M51 242 60 240 63 260 57 299 48 301 51 270Z"],["gastMed","M64 242 69 253 64 290 59 296 61 262Z"]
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
 ["trapUpper","M50 40 73 29 73 52 53 54Z"],["trapMiddle","M53 55 73 53 73 70 49 63Z"],["trapLower","M49 64 73 72 73 105 60 89Z"],
 ["deltRear","M42 39 Q29 35 23 53 L28 66 41 57Z"],["lats","M43 65 49 65 59 91 72 111 59 118 43 95Z"],
 ["triLong","M32 66 39 72 35 104 28 109 29 93Z"],["triLateral","M25 69 31 65 28 94 25 108 19 100Z"],
 ["wristExt","M18 107 27 113 33 110 25 147 14 153 11 137Z"],
 ["erectors","M63 106 73 107 73 135 63 132Z"],["gluteMed","M43 133 63 129 73 138 55 149 41 146Z"],
 ["gluteMax","M41 147 55 150 73 140 73 168 Q54 178 38 160Z"],
 ["bfLong","M40 169 51 175 54 206 48 231 42 227 37 199Z"],
 ["semiT","M53 175 63 174 67 207 60 233 51 229 56 205Z"],
 ["semiM","M64 174 72 170 72 201 67 223 64 210Z"],
 ["gastLat","M44 241 53 235 55 265 50 289 44 281 41 260Z"],
 ["gastMed","M55 235 67 244 66 270 57 298 51 290 57 265Z"]
 ],
 deep:[
 ["supra","M45 39 65 43 65 51 47 52 39 47Z"],
 ["infra","M44 53 65 53 59 70 45 72 38 63Z"],["teresMinor","M43 72 59 70 56 77 42 80Z"],
 ["rhomboids","M66 48 73 47 73 80 61 70 64 59Z"],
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
