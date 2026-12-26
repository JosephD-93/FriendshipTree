// Public-domain source: https://ourairports.com/data/ (airport coordinates, not navigation data).
export const AIRPORT_DATA_URL="https://davidmegginson.github.io/ourairports-data/airports.csv";
export const AIRPORT_CACHE="ft_weather_airports_local_v1";
const seed={
 MAN:{name:"Manchester Airport",city:"Manchester",country:"GB",lat:53.349375,lng:-2.279521,icao:"EGCC"},
 LHR:{name:"London Heathrow Airport",city:"London",country:"GB",lat:51.470748,lng:-0.459909,icao:"EGLL"},
 CAN:{name:"Guangzhou Baiyun International Airport",city:"Guangzhou",country:"CN",lat:23.392401,lng:113.299004,icao:"ZGGG"},
 HAN:{name:"Noi Bai International Airport",city:"Hanoi",country:"VN",lat:21.221201,lng:105.806999,icao:"VVNB"},
 SGN:{name:"Tan Son Nhat International Airport",city:"Ho Chi Minh City",country:"VN",lat:10.8188,lng:106.652,icao:"VVTS"},
 DAD:{name:"Da Nang International Airport",city:"Da Nang",country:"VN",lat:16.0439,lng:108.198997,icao:"VVDN"}
};
const valid=r=>r&&Number.isFinite(r.lat)&&Number.isFinite(r.lng)&&Math.abs(r.lat)<=90&&Math.abs(r.lng)<=180&&typeof r.name==="string"&&r.name.length>0;
const clean=x=>typeof x==="string"?x.trim().toLowerCase():"";
export function readWeatherAirports(storage){try{const x=JSON.parse(storage.getItem(AIRPORT_CACHE)||"null");return x&&typeof x==="object"&&!Array.isArray(x)?{...seed,...x}:{...seed};}catch{return {...seed};}}
export function airportForLabel(label,airports=seed){
 const value=String(label||"").trim(),upper=value.toUpperCase(),code=/^[A-Z]{3}$/.test(upper)?upper:/\(([A-Z]{3})\)$/.exec(upper)?.[1];
 if(code&&Object.hasOwn(airports,code)&&valid(airports[code]))return {...airports[code],code};
 const n=clean(value),matches=Object.entries(airports).filter(([k,r])=>valid(r)&&[r.name,r.icao].some(v=>clean(v)===n));
 if(matches.length===1)return {...matches[0][1],code:matches[0][0]};
 // City-only labels are approximate. Never choose among different airports in the same city.
 const cities=Object.entries(airports).filter(([k,r])=>valid(r)&&clean(r.city)===n&&n);
 return cities.length===1?{...cities[0][1],code:cities[0][0]}:null;
}
function scanCSV(text,visit){
 let row=[],field="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=c;}
 else if(c==='"'&&field==="")quoted=true;
 else if(c===","){row.push(field);field="";}
 else if(c==="\n"){row.push(field.replace(/\r$/,""));visit(row);row=[];field="";}
 else field+=c;
 }
 if(quoted)throw Error("Incomplete airport directory.");
 if(row.length||field){row.push(field.replace(/\r$/,""));visit(row);}
}
export function parseAirportDirectory(text){
 if(typeof text!=="string"||text.length>24000000)throw Error("Airport directory too large.");
 const entries={},duplicates=new Set();let cols=null;
 scanCSV(text,row=>{
  if(!cols){cols=Object.fromEntries(row.map((k,i)=>[k.replace(/^\uFEFF/,""),i]));if(!["iata_code","name","latitude_deg","longitude_deg","type","scheduled_service","municipality","iso_country"].every(k=>Object.hasOwn(cols,k)))throw Error("Unexpected airport directory format.");return;}
  const get=k=>row[cols[k]]||"",code=get("iata_code").toUpperCase(),type=get("type");
  if(!/^[A-Z]{3}$/.test(code)||!["small_airport","medium_airport","large_airport"].includes(type)||get("scheduled_service")!=="yes")return;
  const lat=get("latitude_deg"),lng=get("longitude_deg");
  if(!lat||!lng)return;
  const r={name:get("name").slice(0,120),city:get("municipality").slice(0,80),country:get("iso_country"),lat:Math.round(Number(lat)*20)/20,lng:Math.round(Number(lng)*20)/20,icao:(get("icao_code")||get("gps_code")).slice(0,8)};
  if(!valid(r))return;
  if(Object.hasOwn(entries,code)){duplicates.add(code);return;}entries[code]=r;
 });
 for(const code of duplicates)delete entries[code];
 if(Object.keys(entries).length<100)throw Error("Airport directory incomplete.");
 return entries;
}
export async function downloadWeatherAirports(storage){
 const response=await fetch(AIRPORT_DATA_URL,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error("Airport directory download unavailable.");
 const declared=Number(response.headers.get("content-length"));if(declared>24000000)throw Error("Airport directory too large.");
 const entries=parseAirportDirectory(await response.text());
 storage.setItem(AIRPORT_CACHE,JSON.stringify(entries));
 return {...seed,...entries};
}
