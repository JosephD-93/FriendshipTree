import {calendarDateKey} from "./calendarWeek.js";
export function calendarNow(date=new Date()){
  const rounded=Math.round((date.getHours()*60+date.getMinutes()+date.getSeconds()/60)/5)*5;
  return {date:calendarDateKey(date),minute:Math.min(1440,rounded)};
}
