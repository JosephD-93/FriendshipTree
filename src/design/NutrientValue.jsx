import React from "react";
import {nutritionText} from "./nutritionDisplay.js";
export default function NutrientValue({value,id,unit,rounding,estimated=false,partial=false}){return <span className="ft-nutrient-value" title={[estimated?"Estimated value":null,partial?"Incomplete total; missing data not zero":null].filter(Boolean).join(" · ")||undefined}>{value==null?"—":<>{nutritionText(value,id,"",rounding)}{estimated&&<sup aria-label="estimated">*</sup>}{unit&&<span className="ft-nutrient-unit"> {unit}</span>}</>}</span>}
