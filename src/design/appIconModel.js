export const APP_ICONS=Object.freeze([{"id":"hero","label":"Hero","alias":"LauncherHero"},{"id":"mind","label":"Mind Brain","alias":"LauncherMind"},{"id":"side","label":"Side Brain","alias":"LauncherSide"}]);
export const DEFAULT_APP_ICON="hero";
export function normalizeAppIcon(id){return APP_ICONS.some(x=>x.id===id)?id:DEFAULT_APP_ICON}
