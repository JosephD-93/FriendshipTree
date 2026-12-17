import React from "react";
import {Apple,Bean,Cherry,Leaf,Carrot,Nut,Wheat,GlassWater,Egg,Fish,Drumstick,Beef,Milk,Droplets,Candy,Wine,Sandwich,Soup,Salad,Pizza,CookingPot,CakeSlice,Utensils} from "lucide-react";
import DrinkIcon from "./DrinkIcon.jsx";
import {MEAL_ICONS} from "./mealIcons.js";
const icons={beans:[Bean,"#B68D70"],berries:[Cherry,"#B478AE"],fruit:[Apple,"#DB8576"],greens:[Leaf,"#6A9A70"],vegetables:[Carrot,"#E4A066"],nuts:[Nut,"#C0A17C"],grains:[Wheat,"#D6BB7E"],beverages:[GlassWater,"#80B6D6"],eggs:[Egg,"#DDC9A2"],fish:[Fish,"#83ACC6"],shellfish:[Fish,"#CA9184"],poultry:[Drumstick,"#CFA57E"],meat:[Beef,"#C98080"],dairy:[Milk,"#C4C8D1"],refined:[Sandwich,"#C4AD91"],oils:[Droplets,"#C7B75D"],sugar:[Candy,"#C39BC3"],alcohol:[Wine,"#9D7895"],sandwich:[Sandwich,"#D8AC76"],soup:[Soup,"#C48C60"],porridge:[Soup,"#C5B594"],salad:[Salad,"#90B77D"],pizza:[Pizza,"#DF9F61"],curry:[CookingPot,"#DBB065"],stirfry:[CookingPot,"#B6A26A"],wrap:[Sandwich,"#D8AC76"],dessert:[CakeSlice,"#C993B2"],meal:[Utensils,"#C5B594"]};
export default function FoodIcon({id="meal",drinkKey,drinkSize=1,palette:p={},width=30,add=false}){
 if(drinkKey)return <DrinkIcon kind={drinkKey} size={drinkSize} palette={p} width={width}/>;
 const glyph=Object.hasOwn(MEAL_ICONS,id)?MEAL_ICONS[id]:null;
 if(glyph){const colour=p.habitIconMode==="monochrome"?p.text||"#CBD5E1":p.habitIconMode==="theme"?p.routine||p.accent||glyph.colour:glyph.colour;return <svg width={width} height={width} viewBox="0 0 48 48" aria-hidden="true" style={{display:"block",flexShrink:0}}><g fill="none" stroke={colour} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={glyph.path} transform={add?"translate(1 9) scale(.78)":undefined}/>{add&&<path d="M41 2V12M36 7H46" strokeWidth="2.6"/>}</g></svg>}
 const [Icon,base]=icons[id]||[Utensils,"#C5B594"];
 const custom={flax:"#B58A60",cruciferous:"#77A36F",spices:"#CF6558",processed:"#AA7777"};
 const c=p.habitIconMode==="monochrome"?p.text||"#CBD5E1":p.habitIconMode==="theme"?p.routine||p.accent||base:custom[id]||base;
 if(!custom[id])return <Icon size={width} color={c} strokeWidth={1.8} aria-hidden="true"/>;
 return <svg width={width} height={width} viewBox="0 0 48 48" aria-hidden="true" style={{flexShrink:0}}>
 {id==="flax"&&[[17,12,-25],[31,12,25],[10,32,-25],[24,32,0],[38,32,25]].map(([x,y,a],i)=><g key={i} transform={`translate(${x} ${y}) rotate(${a})`}><path d="M0 -7C6 -3 5 7 0 7S-6 -3 0 -7Z" fill={c}/></g>)}
 {id==="cruciferous"&&<><path d="M19 42L21 24H28L30 42Z" fill={c} opacity=".8"/>{[[13,19,9],[23,12,10],[34,18,9],[24,23,10]].map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} fill={c} stroke={p.surface||"#22332A"} strokeWidth="1"/>)}</>}
 {id==="spices"&&<><path d="M33 11Q37 3 42 6" stroke={c} strokeWidth="3" fill="none" strokeLinecap="round"/><path d="M34 10C47 19 28 43 5 42C20 34 18 13 30 10Z" fill={c}/><path d="M31 17Q29 27 20 32" stroke={p.surface||"#fff"} strokeWidth="1.5" opacity=".55" fill="none"/></>}
 {id==="processed"&&<g transform="rotate(-35 24 24)"><rect x="5" y="15" width="38" height="18" rx="9" fill={c}/><path d="M5 22L1 19V29L5 26M43 22L47 19V29L43 26" fill={c}/><path d="M15 19L19 24M24 19L28 24M33 19L37 24" stroke={p.surface||"#fff"} opacity=".6" strokeWidth="1.8"/></g>}
 </svg>
}
