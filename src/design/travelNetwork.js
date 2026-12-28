import {Capacitor,registerPlugin} from "@capacitor/core";
import {readNetworkPrefs,allowsAutomatic,NETWORK_EVENT,NETWORK_PREF_KEY} from "./travelNetworkModel.js";
export const travelNetwork=registerPlugin("TravelNetwork");
export async function networkStatus(){if(Capacitor.isNativePlatform())try{return await travelNetwork.status()}catch{}return {online:navigator.onLine!==false,wifi:false,metered:true,type:"unknown"};}
export async function automaticNetworkAllowed(){const prefs=readNetworkPrefs(localStorage);return !prefs.wifiOnly||allowsAutomatic(prefs,await networkStatus());}
export function saveNetworkPrefs(prefs){localStorage.setItem(NETWORK_PREF_KEY,JSON.stringify(prefs));window.dispatchEvent(new Event(NETWORK_EVENT));}
export async function confirmNetworkDownload(label){if(await automaticNetworkAllowed())return true;return window.confirm(label+" using mobile or an unverified network?");}
