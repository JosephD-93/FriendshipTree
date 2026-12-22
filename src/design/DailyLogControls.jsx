import React from "react";
import DailyFoodOverview from "./DailyFoodOverview.jsx";
import QuickLogDay from "./QuickLogDay.jsx";
export default function DailyLogControls({day,palette:p,foodDiaryEntries=[],onClose}){
 return <><DailyFoodOverview key={day} day={day} palette={p} foodDiaryEntries={foodDiaryEntries} onClose={onClose} otherLogs={<details><summary>Other quick logs</summary><QuickLogDay day={day} palette={p}/></details>}/></>;
}
