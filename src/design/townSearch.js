// Public town centre, not a user's location. Approximate centre from public mapping data.
export const STARTER_TOWNS=[{id:"new-mills-derbyshire",name:"New Mills",area:"Derbyshire, United Kingdom",lat:53.36592,lng:-1.99986}];
export function townResults(raw){return (Array.isArray(raw?.results)?raw.results:[]).filter(r=>typeof r.name==="string"&&Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)&&Math.abs(r.latitude)<=85&&Math.abs(r.longitude)<=180).map(r=>({id:String(r.id),name:r.name,area:[r.admin2,r.admin1,r.country].filter(Boolean).join(", "),lat:r.latitude,lng:r.longitude,source:"open-meteo"}));}
export function townView(t){return {lat:t.lat,lng:t.lng,span:.035};}
export function townSearchUrl(query){const q=String(query).trim();if(q.length<2||q.length>100)throw Error("Enter a town or city name (2–100 characters).");return "https://geocoding-api.open-meteo.com/v1/search?"+new URLSearchParams({name:q,count:"8",language:"en",format:"json"}).toString();}
