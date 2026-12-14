import React from "react";
import QuickLogDay from "./QuickLogDay.jsx";
import QuickFoodDrink from "./QuickFoodDrink.jsx";
import CronometerHistory from "./CronometerHistory.jsx";
export default function DailyLogControls({day,palette:p}){
 return <><QuickFoodDrink key={day} day={day} palette={p}/><QuickLogDay day={day} palette={p} foodOnly defaultOpen/><CronometerHistory day={day} palette={p}/><QuickLogDay day={day} palette={p}/></>;
}
