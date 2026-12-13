// Coefficients exported from the authors' S-AnthropoAge fitted model.
// Upstream 98116535786b19b0d493b040cf586ff816100ba1 (MIT).
// Verified against independent synthetic holdout cases in run 49178503989.
// https://github.com/JosephD-93/FriendshipTree/actions/runs/49178503989
const coefficients={
  "men": {
    "White": [
      577.9855666258222,
      0.9389209840460558,
      -388.0218680627204,
      55.11260701487403,
      125.27706637911047
    ],
    "Black": [
      578.8376781129969,
      0.9389209840460558,
      -388.0218680627203,
      55.112607014874015,
      125.27706637911048
    ],
    "Mexican-American": [
      577.90968153211,
      0.9389209840460556,
      -388.0218680627199,
      55.11260701487395,
      125.27706637911038
    ],
    "Other": [
      574.3493338485897,
      0.9389209840460556,
      -388.0218680627201,
      55.11260701487398,
      125.27706637911051
    ]
  },
  "women": {
    "White": [
      255.95938309377675,
      0.9512606247291028,
      -189.7864049904575,
      26.545714627769975,
      99.13385652852385
    ],
    "Black": [
      256.2722667590582,
      0.9512606247291028,
      -189.7864049904576,
      26.545714627769993,
      99.13385652852396
    ],
    "Mexican-American": [
      255.3248145749214,
      0.9512606247291024,
      -189.78640499045798,
      26.545714627770057,
      99.13385652852402
    ],
    "Other": [
      253.95449655961673,
      0.9512606247291029,
      -189.7864049904574,
      26.545714627769964,
      99.13385652852416
    ]
  }
};
export const ANTHRO_GROUPS=["White","Black","Mexican-American","Other"];
export function anthropoAge({age,sex,group,height,weight,waist}={}){
 const vals=[age,height,weight,waist].map(x=>typeof x==="number"?x:typeof x==="string"&&x.trim()?Number(x):NaN);
 const [a,h,w,c]=vals,model=Object.hasOwn(coefficients,sex)?coefficients[sex]:null;
 if(!model||!Object.hasOwn(model,group)||!vals.every(Number.isFinite)||a<20||a>84||h<=0||w<=0||c<=0)return null;
 const bmi=w/(h/100)**2,whr=c/h;
 // Conservative supported interpolation domain of verified export; never extrapolate silently.
 if(bmi<18.5||bmi>39||whr<.4||whr>.65)return null;
 const [intercept,ageCoef,logCoef,squareCoef,whrCoef]=model[group],l=Math.log(bmi);
 const out=intercept+ageCoef*a+logCoef*l+squareCoef*l*l+whrCoef*Math.cbrt(whr);
 return Number.isFinite(out)?out:null;
}
