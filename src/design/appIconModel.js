export const APP_ICONS=Object.freeze([{"id":"hero","logo":"hero","shape":"standard","label":"Hero","alias":"LauncherHero"},{"id":"mind","logo":"mind","shape":"standard","label":"Mind Brain","alias":"LauncherMind"},{"id":"side","logo":"side","shape":"standard","label":"Side Brain","alias":"LauncherSide"},{"id":"hero_circle","logo":"hero","shape":"circle","label":"Hero","alias":"LauncherHeroCircle"},{"id":"mind_circle","logo":"mind","shape":"circle","label":"Mind Brain","alias":"LauncherMindCircle"},{"id":"side_circle","logo":"side","shape":"circle","label":"Side Brain","alias":"LauncherSideCircle"}]);
export const DEFAULT_APP_ICON="hero";
export const APP_ICON_SHAPES=Object.freeze([{id:"standard",label:"Rounded square"},{id:"circle",label:"Circle"}]);
export function normalizeAppIcon(id){return APP_ICONS.some(x=>x.id===id)?id:DEFAULT_APP_ICON}
export function appIconDetails(id){return APP_ICONS.find(x=>x.id===normalizeAppIcon(id))}
export function iconsForShape(shape){return APP_ICONS.filter(x=>x.shape===(shape==="circle"?"circle":"standard"))}
