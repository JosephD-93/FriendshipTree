export const PHOTO_REDACTION_KEY="ft_privacy_photo_redactions_v1";
export const PHOTO_CONVERSION_EVENT="ft-privacy-convert-photo";
export const PHOTO_REDACTED_EVENT="ft-privacy-photo-redacted";
export function readPhotoRedactions(storage=globalThis.localStorage){const raw=storage?.getItem(PHOTO_REDACTION_KEY);return raw?JSON.parse(raw):{};}
export function isRedactedPhoto(store,key,storage=globalThis.localStorage){return store==="gallery"&&Object.hasOwn(readPhotoRedactions(storage),String(key));}
export function markPhotoRedacted(key,blob,storage=globalThis.localStorage){if(typeof key!=="string"||!key||!/^sha256-[a-f0-9]{64}$/.test(blob))throw Error("Invalid photo identity");const records=readPhotoRedactions(storage);records[key]={blob};storage.setItem(PHOTO_REDACTION_KEY,JSON.stringify(records));}
export function filterPublicPhotos(rows,storage=globalThis.localStorage){return rows.filter(row=>!isRedactedPhoto("gallery",row.key,storage));}
export function mergePhotoRedactions(a,b){return {...(a||{}),...(b||{})};}
export function redactRestorePhotos(entries,storage=globalThis.localStorage){return (entries||[]).filter(e=>!isRedactedPhoto(e.store,e.key,storage));}
