import React from "react";
import BalanceWheel from "./BalanceWheel.jsx";
import {DIMENSIONS,liveBalance} from "./balanceGeometry.js";
import {categoryColour} from "./appearance.js";

// The live Overview and Appearance Studio use the same visual component.
export default function LiveBalanceWheel({dimensions,palette,onSelect}){
 const {positions,details,score}=liveBalance(dimensions);
 const colors=Object.fromEntries(DIMENSIONS.map(([key,,color])=>[key,categoryColour(palette,key,dimensions?.[key]?.color||color)]));
 return <BalanceWheel positions={positions} details={details} score={score} palette={palette} colors={colors} onSelect={onSelect}/>;
}
