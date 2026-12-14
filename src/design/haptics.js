import {Capacitor,registerPlugin} from "@capacitor/core";
const native=registerPlugin("QuickLog");
export const HAPTIC_KEY="ft_gesture_haptics_v1";
export const HAPTIC_MODES=["off","soft","normal","strong"];
export function hapticMode(storage=globalThis.localStorage){try{const mode=storage?.getItem(HAPTIC_KEY);return HAPTIC_MODES.includes(mode)?mode:"normal"}catch{return "normal"}}
export function gestureHaptic(kind="tick"){try{const strength=hapticMode();if(strength==="off"||Capacitor.getPlatform()!=="android"||!Capacitor.isPluginAvailable("QuickLog"))return;void native.gestureFeedback({kind,strength}).catch(()=>{})}catch{}}

export function syncWidgetHaptics(mode=hapticMode()){try{if(Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("QuickLog"))void native.widgetHaptics({mode}).catch(()=>{})}catch{}}
