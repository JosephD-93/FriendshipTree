import React from "react";
import {Eye,Search,Undo2,Redo2,Sprout,Scissors,Brush,Lasso,Sun,Moon,Settings,Map,GitBranch,Layers,Star,Users,HeartPulse,Brain,BookOpen,Palette,TrendingUp,Target,Shield,Check,X,Wind,UserPlus,Contact,Plus,CalendarDays,LayoutGrid} from "lucide-react";
import {DESIGN_SCALE} from "./appearance.js";
// One outline icon vocabulary for functional controls. Identity and status
// are communicated separately by the enclosing control, not by emoji colour.
const icons={mapstyle:Eye,search:Search,undo:Undo2,redo:Redo2,vine:Sprout,cut:Scissors,rake:Brush,lasso:Lasso,day:Sun,night:Moon,cfg:Settings,map:Map,branch:GitBranch,stack:Layers,overall:Star,social:Users,health:HeartPulse,mind:Brain,knowledge:BookOpen,creativity:Palette,growth:TrendingUp,purpose:Target,rest:Moon,security:Shield,confirm:Check,close:X,clear:Wind,person:UserPlus,group:Users,contacts:Contact,tracker:HeartPulse,add:Plus,calendar:CalendarDays,overview:LayoutGrid};
export default function DesignIcon({name,size=DESIGN_SCALE.icon,...props}){
 const Icon=icons[name]||Plus;
 return <Icon {...props} size={size} strokeWidth={1.8} aria-hidden="true" focusable="false"/>;
}
