import React from "react";
import DailyFoodOverview from "./DailyFoodOverview.jsx";
import QuickLogDay from "./QuickLogDay.jsx";
export default function DailyLogControls({day,palette:p,foodDiaryEntries=[]}){
 return <><DailyFoodOverview key={day} day={day} palette={p} foodDiaryEntries={foodDiaryEntries}/><details><summary>Other quick logs</summary><QuickLogDay day={day} palette={p}/></details></>;
}
