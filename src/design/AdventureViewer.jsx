import React,{useEffect,useMemo,useState,useRef,useId} from "react";
import WalletEvidencePanel from "./WalletEvidencePanel.jsx";
import JourneyRecordEditor from "./JourneyRecordEditor.jsx";
import TravelEvidenceSettings from "./TravelEvidenceSettings.jsx";
import RailHistorySetup from "./RailHistorySetup.jsx";
import RoutineLearningPanel from "./RoutineLearningPanel.jsx";
import WifiPlaceSettings from "./WifiPlaceSettings.jsx";
import {consolidateAdventureStays} from "./stayContinuity.js";
import {useTravelEvidence} from "./useTravelEvidence.js";
import {useTimelineJourneys} from "./useTimelineJourneys.js";
import {applyTimelineJourneys} from "./timelineJourneys.js";
import {resolveSupportedJourneys} from "./recognitionEvidence.js";
import RecognitionEvidencePanel from "./RecognitionEvidencePanel.jsx";
import RecordEvidenceDetails from "./RecordEvidenceDetails.jsx";
import {applyTravelEvidence} from "./travelEvidence.js";
import {ADVENTURE_EDITS_KEY,ADVENTURE_EDITS_EVENT,readAdventureEdits,saveAdventureEdit,undoAdventureEdit,makeAdventureEdit,applyAdventureEdits,journeyEndpoints,resolveAdventureSelection,sameLocationSelection,canReferenceLocation,applySameLocationSelection,journeySelectionDraft,applySameJourneySelection} from "./adventureEdits.js";
import LocationEvidenceDetails from "./LocationEvidenceDetails.jsx";
import {locationVisitDetails,STAY_REVIEW_KEY,PLACES_KEY,getPlaces,writeLocations,makeStayReview,readEffectiveVisits} from "./locationHistory.js";
import {useStreetRegions} from "./StreetRegions.jsx";
import {locationAncestors} from "./locationBoundaries.js";
import {createPortal} from "react-dom";
import {Map as MapIcon,Footprints,Bike,CarFront,Bus,TrainFront,Route,Pencil,Check,CheckCircle,X} from "lucide-react";
import {Plot,useLocationHistory,LocationManagerButton} from "./LocationManager.jsx";
import {getDay,ADVENTURE_EVENT} from "./adventureStorage.js";
import {journeySegments,mapNameSuggestions,estimateJourneys,JOURNEY_MODES,JOURNEY_CORRECTIONS_KEY,JOURNEY_CORRECTIONS_EVENT,applyJourneyCorrections,saveJourneyCorrection} from "./adventureModel.js";
import {adventureReview,adventureCandidate,adventurePlaceMarkers,resolvedAdventureZones,adventureTimelineRows} from "./adventureReview.js";
import {readTemplates} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {readArray} from "./locationHistory.js";
import {DISMISSED_KEY,stageDetectedTask,stageDetectedEvent} from "./activityDetection.js";
import LocationActivityCreator,{locationActivityTheme} from "./LocationActivityCreator.jsx";
import "./AdventureReview.css";
import {weekTime} from "./calendarWeek.js";
import {durationLabel} from "./eventTemplates.js";
import "./LocationManager.css";
export function AdventureViewer({day,palette,onClose,tasks=[],setTasks,events=[],setEvents,automation=null,initialJourneyId="",healthData=null}){const {visits,places}=useLocationHistory();const {regions}=useStreetRegions();const [journeyCorrections]=useState(()=>readArray(localStorage,JOURNEY_CORRECTIONS_KEY));const [points,setPoints]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[selected,setSelected]=useState(initialJourneyId),[knownOnly,setKnownOnly]=useState(false),[groupBuildings,setGroupBuildings]=useState(()=>localStorage.getItem("ft_adventure_group_buildings")==="on"),[simple,setSimple]=useState(()=>localStorage.getItem("ft_adventure_simple_map")!=="off"),[focusRequest,setFocusRequest]=useState(null),[picking,setPicking]=useState(false),[pin,setPin]=useState(null),[templates,setTemplates]=useState(()=>{try{return readTemplates(localStorage)}catch{return []}}),[notice,setNotice]=useState("");
 useEffect(()=>{const refresh=()=>{try{setTemplates(readTemplates(localStorage))}catch(e){setNotice(e.message)}};window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 useEffect(()=>{let live=true;const load=()=>{setLoading(true);getDay(day).then(p=>{if(live){setPoints(p);setLoading(false);setError("")}}).catch(e=>{if(live){setError(e.message||"Route storage unavailable");setLoading(false)}})};load();window.addEventListener(ADVENTURE_EVENT,load);return()=>{live=false;window.removeEventListener(ADVENTURE_EVENT,load)}},[day]);
 const [edits,setEdits]=useState(()=>readAdventureEdits(localStorage)),[joining,setJoining]=useState(false),[joinEnd,setJoinEnd]=useState("");
 const evidence=useTravelEvidence(true,day);
 const importedJourneys=useTimelineJourneys(day);
 const [multi,setMulti]=useState([]),[multiNotice,setMultiNotice]=useState(""),[selectingReference,setSelectingReference]=useState(false),[multiMode,setMultiMode]=useState("unknown"),[journeyDraft,setJourneyDraft]=useState(null);
 const held=useRef(null),suppressClick=useRef(null);
 const cancelHold=()=>{if(held.current){clearTimeout(held.current.timer);held.current=null}};
 useEffect(()=>()=>{cancelHold();suppressClick.current=null},[]);
 const [selectionAnchor,setSelectionAnchor]=useState(null),[mapReview,setMapReview]=useState(false);
 const persistEdits=next=>{localStorage.setItem(ADVENTURE_EDITS_KEY,JSON.stringify(next));setEdits(next);window.dispatchEvent(new Event(ADVENTURE_EDITS_EVENT))};
 const route=useMemo(()=>journeySegments(points),[points]),allStops=useMemo(()=>adventureReview({day,visits,places,templates,tasks,events,dismissed:readArray(localStorage,DISMISSED_KEY)}),[visits,places,day,templates,tasks,events]),resolved=useMemo(()=>resolvedAdventureZones(allStops),[allStops]);
 const baseJourneys=useMemo(()=>resolveSupportedJourneys(applyTravelEvidence(day,applyJourneyCorrections(applyTimelineJourneys(day,estimateJourneys(day,points,resolved,regions,places),importedJourneys,resolved,points),[...journeyCorrections,...edits.flatMap(e=>e.learning?[e.learning]:[]).slice(-200)]),healthData?.workouts||[],evidence?.intervals||[]),resolved),[day,points,resolved,regions,places,journeyCorrections,edits,healthData,evidence,importedJourneys]);
 const continuous=useMemo(()=>consolidateAdventureStays({day,stays:resolved,journeys:baseJourneys,places,points,motion:evidence?.intervals||[],wifi:evidence?.wifi,edits,reviews:readArray(localStorage,STAY_REVIEW_KEY)}),[day,resolved,baseJourneys,places,points,evidence,edits]);
 const edited=useMemo(()=>applyAdventureEdits(day,continuous,baseJourneys,edits,places,points),[day,continuous,baseJourneys,edits,places,points]);
 const stops=edited.stays.filter(v=>!knownOnly||v.status==="recognised"||v.ambiguous),journeys=edited.journeys.map(j=>{const ends=journeyEndpoints(j,edited.stays,places);return {...j,...ends,name:ends.from&&ends.to?ends.from+" → "+ends.to:j.name}});
 const journeyIcon=m=>({walking:Footprints,running:Footprints,cycling:Bike,car:CarFront,bus:Bus,train:TrainFront,vehicle:CarFront,unknown:Route}[m]||Route);
 const displayStops=stops.map(s=>{if(!groupBuildings||s.ambiguous||s.status!=="recognised")return s;const child=places.find(p=>p.id===s.placeId),root=child&&places.find(p=>p.id===locationAncestors(child,places).at(-1));return root?{...s,placeId:root.id,name:root.name,lat:root.lat,lng:root.lng}:s});
 const markers=adventurePlaceMarkers(displayStops),timelineRows=adventureTimelineRows([...displayStops,...journeys].sort((a,b)=>a.start-b.start));
 const selectedRow=resolveAdventureSelection(timelineRows,selected,selectionAnchor),activeId=selectedRow?.id||selected,selectedJourney=journeys.find(j=>j.id===activeId),chosen=stops.find(m=>m.id===activeId),place=places.find(p=>p.id===chosen?.placeId&&p.status==="recognised"),joinRow=timelineRows.find(r=>r.id===joinEnd);
 const multiRows=sameLocationSelection(timelineRows,multi),multiIds=new Set(multi.map(r=>r.id)),multiActive=multi.length>0||selectingReference;
 const journeyMulti=!!multi[0]?.journey;
 let multiJourneyRange=null;if(journeyMulti&&multiRows&&multi.length>1)try{multiJourneyRange=journeySelectionDraft(timelineRows,multi,edited.stays,places)}catch{}
 const formId=useId(),[draftStatus,setDraftStatus]=useState(null),editorKey=selected+":"+joinEnd;
 const editingRecord=selectedRow||selectionAnchor;
 const sheetOpen=!multiActive&&!!selected&&!!editingRecord&&!mapReview&&(!joining||!!joinRow);
 const selectedRows=selectedRow?(joining&&joinRow?timelineRows.filter(r=>r.start>=Math.min(selectedRow.start,joinRow.start)&&r.end<=Math.max(selectedRow.end,joinRow.end)):[selectedRow]):[];
 const selectStay=id=>{setMulti([]);setSelectingReference(false);setMultiNotice("");if(joining&&id&&id!==activeId){setJoinEnd(id);return}setJoining(false);setJoinEnd("");setSelected(id);setSelectionAnchor(timelineRows.find(r=>r.id===id)||null);setNotice("");setMapReview(false);setPin(null);setPicking(false);};
 const closeEditor=()=>{setDraftStatus(null);setMulti([]);setSelectingReference(false);setMultiNotice("");setNotice("");setSelected("");setSelectionAnchor(null);setJoining(false);setJoinEnd("");setMapReview(false);setPicking(false);setPin(null)};
 const backToEditor=()=>{setMapReview(false);setPicking(false)};
 const cancelMulti=()=>{cancelHold();setMulti([]);setSelectingReference(false);setMultiNotice("");setJourneyDraft(null)};
 const beginMulti=row=>{
  if(!row.journey&&!canReferenceLocation(row)){setMultiNotice("Choose a journey or recognised location first.");return;}
  closeEditor();setKnownOnly(false);setMulti([row]);setMultiMode(row.journey&&Object.hasOwn(JOURNEY_MODES,row.mode)?row.mode:"unknown");setJourneyDraft(null);setMultiNotice("");
 };
 const toggleMulti=row=>{
  if(!journeyMulti&&row.journey){setMultiNotice("Start by holding a journey to combine travel records.");return;}
  setJourneyDraft(null);setMultiNotice("");setMulti(old=>{
   if(old[0]?.id===row.id)return old.length===1?[]:old;
   return old.some(r=>r.id===row.id)?old.filter(r=>r.id!==row.id):[...old,row];
  });
 };
 const holdRow=(event,row)=>{
  if(event.button!==0||!event.isPrimary)return;
  cancelHold();suppressClick.current=null;
  if(multiActive||joining||row.gap)return;
  const x=event.clientX,y=event.clientY,id=event.pointerId;
  const timer=setTimeout(()=>{held.current=null;suppressClick.current={id:row.id};beginMulti(row)},450);
  held.current={x,y,id,timer};
 };
 const moveHold=event=>{const h=held.current;if(h&&h.id===event.pointerId&&Math.hypot(event.clientX-h.x,event.clientY-h.y)>10)cancelHold()};
 const tapRow=row=>{
  const suppressed=suppressClick.current;suppressClick.current=null;
  if(suppressed?.id===row.id)return;
  if(selectingReference)beginMulti(row);else if(multiActive)toggleMulti(row);else if(sheetOpen&&!joining&&row.id===activeId)closeEditor();else selectStay(row.id);
 };
 const confirmSameJourney=()=>{
  try{if(!journeyDraft){const range=journeySelectionDraft(timelineRows,multi,edited.stays,places);setJourneyDraft({mode:multiMode,from:range.from||"",to:range.to||""});setMultiNotice("");return;}
   const range=journeySelectionDraft(timelineRows,multi,edited.stays,places);
   if(range.includesStay&&!window.confirm("This will convert the selected recognised stops into one journey. Their original evidence will be retained. Continue?"))return;
   const next=applySameJourneySelection(day,timelineRows,multi,journeyDraft,readAdventureEdits(localStorage));persistEdits(next);cancelMulti();setNotice("Selected records combined into one journey. Original evidence retained.");
  }catch(e){setMultiNotice(e.message)}
 };
 const confirmSameLocation=()=>{
  try{const latest=readAdventureEdits(localStorage),next=applySameLocationSelection(day,timelineRows,multi,places,latest);persistEdits(next);cancelMulti();setNotice("Selected records now share the same location. Original evidence retained.")}
  catch(e){setMultiNotice(e.message)}
 };
 useEffect(()=>{if(!selected||!selectedRow)return;if(!selectionAnchor)setSelectionAnchor(selectedRow);},[selected,selectedRow,selectionAnchor]);
 useEffect(()=>{if(!activeId||!sheetOpen)return;const node=document.getElementById("ft-adventure-record-"+activeId),dialog=node?.closest(".ft-location-dialog");if(!node||!dialog)return;
 const box=node.getBoundingClientRect(),parent=dialog.getBoundingClientRect();
 dialog.scrollTop+=box.top-parent.top-64;
 },[activeId,sheetOpen]);
 useEffect(()=>{if(mapReview)document.querySelector(".ft-adventure-dialog .ft-map-plot")?.scrollIntoView({block:"start"});},[mapReview]);
 const saveRecord=draft=>{try{const rows=selectedRows;if(!selectedRow||!rows.length)throw Error("This record changed. Close the editor and select it again.");const now=new Date(),today=now.toLocaleDateString("sv-SE");if(day>today||day===today&&Math.max(...rows.map(r=>r.end))>now.getHours()*60+now.getMinutes())throw Error("Only completed time ranges can be confirmed.");
 const edit=makeAdventureEdit(day,rows,draft,edits);
 if(rows.length===1&&selectedJourney&&!selectedJourney.manualEdit&&draft.kind==="journey"){const training=saveJourneyCorrection([],selectedJourney,draft.mode);edit.learning=training[0];}
 persistEdits(saveAdventureEdit(edits,edit));closeEditor();setNotice("Record saved. Original evidence retained.");
 }catch(e){setNotice(e.message)}};
 const undoRecord=()=>{try{persistEdits(undoAdventureEdit(edits,activeId));selectStay("");setNotice("Original records restored.")}catch(e){setNotice(e.message)}};
 const toggleJoin=()=>{setKnownOnly(false);setJoining(v=>!v);setJoinEnd("")};
 const selectMarker=id=>{if(chosen?.placeId===id)return;const marker=markers.find(m=>m.id===id);if(marker?.stopIds.length)selectStay(marker.stopIds[0])};
 const inspect=()=>{if(chosen&&Number.isFinite(chosen.lat)&&Number.isFinite(chosen.lng)){setFocusRequest({lat:chosen.lat,lng:chosen.lng});setSimple(false);setMapReview(true)}};
 const review=(action,target)=>{if(!chosen)return;try{const r=makeStayReview(chosen,action,target);writeLocations(STAY_REVIEW_KEY,[...readArray(localStorage,STAY_REVIEW_KEY).filter(v=>v.id!==r.id),r]);if(action==="assign"){const latestPlaces=getPlaces(localStorage),updated=resolvedAdventureZones(adventureReview({day,visits:readEffectiveVisits(localStorage),places:latestPlaces})),assigned=updated.filter(v=>v.placeId===target&&!v.ambiguous&&v.start<chosen.end&&v.end>chosen.start),minutes=assigned.reduce((n,v)=>n+Math.min(v.end,chosen.end)-Math.max(v.start,chosen.start),0),name=latestPlaces.find(p=>p.id===target)?.name||"selected place";if(!minutes){setNotice("Assignment saved, but the location could not be resolved. Review the stay again.");return;}setNotice(minutes<chosen.end-chosen.start?"Part of this stay assigned to "+name+". Some evidence remains unresolved.":"Location assigned to "+name+".");}else setNotice("Stay hidden. Restore it below if needed.");selectStay("")}catch(e){setNotice(e.message)}};
 const ignored=readArray(localStorage,STAY_REVIEW_KEY).filter(r=>r.day===day&&r.action==="ignore");
 const stage=c=>{if(c.template.kind==="event"){if(!setEvents)return;setEvents(prev=>stageDetectedEvent(prev,c))}else{if(!setTasks)return;setTasks(prev=>stageDetectedTask(prev,c))}setNotice("Added to "+day+" for confirmation.")};

 return createPortal(<div className="ft-location-overlay" style={{"--loc-bg":palette.frame,"--loc-text":palette.text,"--loc-grid":palette.grid,"--loc-surface":palette.surface}} onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()} onClickCapture={e=>{if(!sheetOpen||!(e.target instanceof Element)||!e.currentTarget.contains(e.target)||e.target.closest(".ft-adventure-editor-sheet")||e.target.closest(".ft-adventure-zone-select"))return;closeEditor()}} onClick={e=>e.stopPropagation()}><section className={"ft-location-dialog ft-adventure-dialog"+(sheetOpen?" editor-open":"")+(multiActive?" multi-open":"")} role="dialog" aria-label="Adventure viewer"><header><div><strong>Adventure</strong><div><small>{new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</small></div></div><button onClick={onClose}>Close</button></header>
 <div className="ft-location-stats"><span><b>{markers.length}</b>Places</span><span><b>{stops.length}</b>Stays</span><span><b>{journeys.length}</b>Journeys</span><span><b>{(route.distance/1000).toFixed(1)} km</b>Recorded path*</span></div>
 <div className="ft-location-row ft-adventure-map-mode" role="group" aria-label="Map detail"><button type="button" aria-pressed={simple} onClick={()=>{setSimple(true);localStorage.setItem("ft_adventure_simple_map","on")}}>Main places</button><button type="button" aria-pressed={!simple} onClick={()=>{setSimple(false);localStorage.setItem("ft_adventure_simple_map","off")}}>Routes & details</button><label><input type="checkbox" checked={knownOnly} onChange={e=>{setKnownOnly(e.target.checked);selectStay("")}}/> Known only</label><label><input type="checkbox" checked={groupBuildings} onChange={e=>{setGroupBuildings(e.target.checked);localStorage.setItem("ft_adventure_group_buildings",e.target.checked?"on":"off")}}/> Group buildings</label></div>
 {loading?<small>Reading recorded paths…</small>:<Plot key={day} places={markers} selected={chosen?.placeId||""} onSelect={selectMarker} onPoint={picking?coords=>{setPin(coords);setPicking(false);setMapReview(false)}:undefined} focusRequest={focusRequest} durationMarkers paths={simple?[]:route.segments} visits={visits} knownPlaces={places}/>}
 {picking&&<small>Use Add pin in map controls, then tap the exact position. You can still pan and zoom.</small>}
 <small>{simple?"Dot size reflects total time at each place. Select a dot to review its stays.":"Lines connect available GPS readings, not measured road routes. Gaps over 30 minutes are not joined."} *Estimated distance.</small>
 {error&&<p role="alert">{error}</p>}{!loading&&!points.length&&<small>No route points available for this day; recorded visits can still be reviewed.</small>}
 <section className="ft-adventure-review" style={locationActivityTheme(palette)}><div className="ft-location-row"><strong>Day in order</strong>{!multiActive&&<button type="button" disabled={joining} onClick={()=>{if(selectedRow&&(selectedRow.journey||canReferenceLocation(selectedRow)))beginMulti(selectedRow);else{closeEditor();setSelectingReference(true)}}}>Select records</button>}</div>{!multiActive&&multiNotice&&<small role="status">{multiNotice}</small>}{joining&&<div className="ft-location-row"><small>Tap the other end of the journey or stay. All records between are included.</small><button onClick={toggleJoin}>Cancel joining</button></div>}<div className="ft-adventure-vertical" aria-label="Recorded location time blocks">{timelineRows.map(m=><div key={m.id} id={"ft-adventure-record-"+m.id} className={"ft-adventure-record"+(activeId===m.id?" selected":"")+(multiIds.has(m.id)?" multi-selected":"")+(multi[0]?.id===m.id?" multi-reference":"")}><div className={"ft-adventure-zone"+(m.gap?" gap":"")}><button type="button" className="ft-adventure-zone-select" style={{minHeight:m.gap?Math.max(44,Math.min(80,(m.end-m.start)*.42)):Math.max(44,Math.min(140,(m.end-m.start)*.42))}} aria-label={(m.gap?"Unidentified":m.name)+" "+weekTime(m.start)+" to "+weekTime(m.end)} aria-pressed={activeId===m.id||joining&&selectedRows.some(r=>r.id===m.id)||multiIds.has(m.id)} aria-expanded={activeId===m.id&&sheetOpen} data-state={m.gap?"gap":m.journey?"journey":m.ambiguous||m.reviewOnly?"ambiguous":m.logged.length?"logged":m.suggestions.length?"suggested":"review"} onPointerDown={e=>holdRow(e,m)} onPointerMove={moveHold} onPointerUp={cancelHold} onPointerCancel={cancelHold} onPointerLeave={cancelHold} onContextMenu={e=>{e.preventDefault();cancelHold();if(!multiActive&&!joining&&!m.gap){suppressClick.current={id:m.id,until:Date.now()+1200};beginMulti(m)}}} onClick={()=>tapRow(m)}><span className="ft-adventure-zone-times"><span>{weekTime(m.start)}</span><span>{weekTime(m.end)}</span></span><span className="ft-adventure-zone-bar" aria-hidden="true"/><span className="ft-adventure-zone-label">{m.gap?<><strong>Unidentified</strong><small>No location data</small></>:<><strong>{m.journey&&React.createElement(journeyIcon(m.mode),{size:16,"aria-hidden":true,style:{verticalAlign:"middle",marginRight:5}})}{m.name}{multi[0]?.id===m.id&&<span className="ft-adventure-reference-label"> Main</span>}</strong><small>{durationLabel(m.end-m.start)}{m.journey?" · "+JOURNEY_MODES[m.mode]+(Number.isFinite(m.distance)?" · "+(m.distance/1000).toFixed(2)+" km":"")+(m.corrected?" · Confirmed":m.learned?" · Usual route":" · Estimated"):m.ambiguous?" · Review conflict":m.status!=="recognised"?" · Identify":m.manualEdit?" · Confirmed":m.wifiEvidence?" · Wi-Fi supported":m.siteContinuity?" · Estimated continuity":""}</small></>}</span>{multiActive?(multiIds.has(m.id)?<CheckCircle size={17} aria-hidden="true" className="ft-adventure-edit-icon"/>:<span className={"ft-adventure-select-circle"+(!journeyMulti&&multi.length>0&&m.journey?" unavailable":"")} aria-hidden="true"/>):<Pencil size={15} aria-hidden="true" className="ft-adventure-edit-icon"/>}</button></div>
</div>)}</div><div className="ft-adventure-key"><span>● Suggestion</span><span>✓ Activity logged</span><span>◌ Stay only</span></div>
 {!stops.length&&<small>No visible visits for this day.</small>}{!loading&&!journeys.length&&<small>No journeys identified from available movement evidence.</small>}
 {ignored.length>0&&<details><summary>Hidden stays ({ignored.length})</summary>{ignored.map(r=><div key={r.id} className="ft-location-row"><small>{r.name||"Unidentified stop"} · {weekTime(r.start)}–{weekTime(r.end)}</small><button type="button" onClick={()=>writeLocations(STAY_REVIEW_KEY,readArray(localStorage,STAY_REVIEW_KEY).filter(v=>v.id!==r.id))}>Restore</button></div>)}</details>}
 {notice&&!sheetOpen&&<small role="status">{notice}</small>}</section>
 {sheetOpen&&<aside className="ft-adventure-editor-sheet" role="region" aria-label="Edit selected Adventure record" style={locationActivityTheme(palette)}><div className="ft-adventure-sheet-heading"><div><strong>{editingRecord.gap?"Unidentified":editingRecord.name}</strong><small>{weekTime(editingRecord.start)}–{weekTime(editingRecord.end)}</small></div><div className="ft-adventure-corner-actions">{selectedRow&&draftStatus?.key===editorKey&&draftStatus.dirty&&<button type="submit" form={formId} className="ft-adventure-corner-save" disabled={!draftStatus.valid} aria-label="Save changes" title="Save changes"><Check size={24} strokeWidth={3}/></button>}<button type="button" className="ft-adventure-corner-cancel" onClick={closeEditor} aria-label="Cancel changes and close editor" title="Cancel changes"><X size={23} strokeWidth={2.5}/></button></div></div><div className="ft-adventure-sheet-body">{selectedRow?<><JourneyRecordEditor key={editorKey} formId={formId} editorKey={editorKey} onDraftStatus={setDraftStatus} record={chosen||selectedRow} rows={selectedRows} stays={edited.stays} places={places} onSave={saveRecord} onClose={closeEditor} onJoin={toggleJoin} onUndo={undoRecord} joining={joining}/>{!joining&&!selectedRow.gap&&<RecordEvidenceDetails day={day} record={chosen||selectedRow} travel={evidence} places={places} points={points} stays={edited.stays}/>}{!joining&&chosen&&!chosen.manualEdit&&<details className="ft-location-edit"><summary>More location options & activities</summary><StayResolver key={chosen.id} stay={chosen} places={places} palette={palette} pin={pin} inspect={inspect} pick={()=>{inspect();setPicking(true)}} assign={id=>review("assign",id)} ignore={()=>{if(window.confirm("Hide this stay from the timeline? Raw location history will be retained."))review("ignore")}} leave={()=>selectStay("")}/><StopReview key={chosen.id} stop={chosen} place={place} palette={palette} stage={stage} canTask={!!setTasks&&!chosen.ambiguous} canEvent={!!setEvents&&!chosen.ambiguous}/></details>}{notice&&<small role="status">{notice}</small>}</>:<small role="alert">Location data has changed. Close this editor and tap the updated record to continue.</small>}</div></aside>}
 {multiActive&&<aside className="ft-adventure-selection-banner ft-adventure-multi-toolbar" aria-label={journeyMulti?"Selected journey records":"Selected locations"} style={locationActivityTheme(palette)}><div><strong>{multi[0]?multi[0].name+" · Main":"Choose main record"}</strong><small>{multi[0]?multi.length+" selected · "+(journeyMulti?"Tap journey fragments and all intervening records":"Tap other locations or gaps"):"Tap a journey or recognised location to start."}</small>{!multiRows&&<small role="alert">Timeline changed. Cancel and select the records again.</small>}{journeyMulti&&multi.length>1&&!multiJourneyRange&&multiRows&&<small>Select intervening records. Overlaps or empty gaps of up to two minutes are allowed between journeys.</small>}{multiJourneyRange?.includesStay&&<small>Includes recognised stops. Check before combining.</small>}{multiNotice&&<small role="status">{multiNotice}</small>}</div>
 {journeyMulti&&!journeyDraft&&<label>Transport<select value={multiMode} onChange={e=>setMultiMode(e.target.value)}>{Object.entries(JOURNEY_MODES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
 {journeyDraft&&multiJourneyRange&&<div className="ft-adventure-journey-merge-fields"><strong>{weekTime(multiJourneyRange.start)}–{weekTime(multiJourneyRange.end)}</strong><label>Transport<select value={journeyDraft.mode} onChange={e=>setJourneyDraft(d=>({...d,mode:e.target.value}))}>{Object.entries(JOURNEY_MODES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>From<input value={journeyDraft.from} onChange={e=>setJourneyDraft(d=>({...d,from:e.target.value}))} placeholder="Unknown"/></label><label>To<input value={journeyDraft.to} onChange={e=>setJourneyDraft(d=>({...d,to:e.target.value}))} placeholder="Unknown"/></label></div>}
 <button type="button" onClick={cancelMulti}>Cancel</button><button type="button" className="ft-adventure-same-location" disabled={multi.length<2||!multiRows||journeyMulti&&!multiJourneyRange} onClick={journeyMulti?confirmSameJourney:confirmSameLocation}><Check size={16}/> {journeyMulti?journeyDraft?"Confirm journey":"Same journey":"Same location"}</button></aside>}
 {selected&&mapReview&&<div className="ft-adventure-selection-banner"><small>{picking?"Choose a pin on the map":"Review location on map"}</small><button type="button" onClick={backToEditor}>Back to editing</button></div>}
 {selected&&joining&&!joinRow&&!mapReview&&<div className="ft-adventure-selection-banner"><small>Tap the other end of the journey or stay.</small><button type="button" onClick={toggleJoin}>Cancel joining</button></div>}
 <RoutineLearningPanel tasks={tasks} events={events} places={places} templates={templates}/>
 <WifiPlaceSettings places={places} status={evidence}/>
 <TravelEvidenceSettings/>
 <RailHistorySetup/>
 <RecognitionEvidencePanel day={day} stays={edited.stays} journeys={journeys} edits={edits} travel={evidence} places={places} points={points} onReview={id=>{setKnownOnly(false);selectStay(id)}}/>
 <WalletEvidencePanel day={day} stops={stops} places={places} points={points} onReview={selectStay}/>
 {automation&&<details className="ft-location-edit"><summary>Recording & automated activities</summary>{automation}</details>}
 <LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks} events={events} setEvents={setEvents}/></section></div>,document.body);
}
export function AdventureButton({day,palette,tasks,setTasks,events,setEvents}){const [open,setOpen]=useState(false);return <><button type="button" onClick={()=>setOpen(true)} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",padding:12,border:"1px solid "+palette.grid,borderRadius:10,background:palette.surface,color:palette.text,fontWeight:700}}><MapIcon size={20}/> Adventure</button>{open&&<AdventureViewer day={day} palette={palette} tasks={tasks} setTasks={setTasks} events={events} setEvents={setEvents} onClose={()=>setOpen(false)}/>}</>;}

export function StopReview({stop,place,palette,stage,canTask,canEvent}){
 const availableTemplates=(()=>{try{return readTemplates(localStorage).filter(t=>(t.kind==="task"&&canTask)||(t.kind==="event"&&canEvent))}catch{return []}})();
 const [title,setTitle]=useState(place?.name||""),[kind,setKind]=useState(canTask?"task":"event"),[start,setStart]=useState(weekTime(stop.start)),[end,setEnd]=useState(weekTime(Math.min(1439,stop.end))),[message,setMessage]=useState(""),[manual,setManual]=useState(false),[linked,setLinked]=useState(null);
 const add=()=>{try{const c=adventureCandidate(stop,{title,kind,start,end,template:linked||stop.suggestions.find(c=>c.template.kind===kind&&c.template.title.trim().toLowerCase()===title.trim().toLowerCase())?.template,color:kind==="task"?palette.routine:palette.work});stage(c);setManual(false);setMessage("Activity staged for confirmation.")}catch(e){setMessage(e.message)}};
 return <div className="ft-location-activity-creator ft-adventure-stop" style={locationActivityTheme(palette)}><strong>{stop.name}</strong><span>{weekTime(stop.start)}–{weekTime(stop.end)} · {durationLabel(stop.end-stop.start)}</span>
 <LocationEvidenceDetails palette={palette} evidence={[{id:stop.id,source:"visit",label:stop.name,day:stop.day,visitDetails:locationVisitDetails(stop)}]}/>{stop.ambiguous&&<small>Overlapping location records — check which place is correct before logging.</small>}{stop.autoResolved&&<small>Overlapping evidence automatically resolved to this recognised location.</small>}{!stop.finished&&<small>This visit has not finished yet.</small>}
 {stop.logged.map(r=><div className="ft-adventure-existing" key={r.id}><strong>{r.title}</strong><small>{weekTime(r.start)}–{weekTime(r.end)} · {r.confirmed?"Confirmed":"Awaiting confirmation"}</small></div>)}
 {stop.overlapping.length>0&&<details><summary>{stop.overlapping.length} existing activities overlap this stay</summary>{stop.overlapping.map(r=><small key={r.id} style={{display:"block"}}>{r.title} · {weekTime(r.start)}–{weekTime(r.end)}</small>)}</details>}
 {stop.suggestions.map(c=><div className="ft-adventure-existing" key={c.id}><strong>{c.template.title}</strong><small>{weekTime(c.start)}–{weekTime(c.end)} · {c.template.kind==="event"?"Event":c.template.routineId?"Routine":"Task"}</small><button type="button" disabled={c.template.kind==="event"?!canEvent:!canTask} onClick={()=>stage(c)}>Add to timeline</button><button type="button" disabled={c.template.kind==="event"?!canEvent:!canTask} onClick={()=>{setLinked(c.template);setKind(c.template.kind);setTitle(c.template.title);setStart(weekTime(c.start));setEnd(weekTime(c.end));setManual(true)}}>Adjust times</button></div>)}
 {stop.finished&&(canTask||canEvent)&&<><button type="button" aria-expanded={manual} onClick={()=>{setLinked(null);setManual(v=>!v)}}>{manual?"Cancel":"Log an activity from this stay"}</button>{manual&&<><div className="ft-lac-types" role="group" aria-label="Activity type">{[["task",canTask],["event",canEvent]].filter(x=>x[1]).map(([type])=><button type="button" key={type} aria-pressed={kind===type} onClick={()=>{setLinked(null);setKind(type)}}>{type==="task"?"Task":"Event"}</button>)}</div><label>Use existing task, routine or event<select value={linked?.id||""} onChange={e=>{const t=availableTemplates.find(t=>t.id===e.target.value);setLinked(t||null);if(t){setTitle(t.title);setKind(t.kind==="event"?"event":"task")}}}><option value="">Create one-off activity</option>{availableTemplates.map(t=><option key={t.id} value={t.id}>{t.title} · {t.routineId?"Routine":t.kind==="event"?"Event":"Task"}</option>)}</select></label><label>Activity name<input value={title} onChange={e=>{setLinked(null);setTitle(e.target.value)}}/></label><div className="ft-lac-visit-grid"><label>Start<input type="time" value={start} onChange={e=>setStart(e.target.value)}/></label><label>End<input type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label></div><small>Adjust the times if only part of the visit was spent on this activity. Review any overlaps.</small><button type="button" className="ft-lac-save" onClick={add}>Add to timeline</button></>}</>}
 {place?<LocationActivityCreator key={place.id} place={place} palette={palette}/>:<small>Recognise this location in the location manager to create a repeating activity rule.</small>}
 {message&&<small role="status">{message}</small>}</div>
}

function StayResolver({stay,places,palette,pin,inspect,pick,assign,ignore,leave}){
 const {regions}=useStreetRegions();
 const [name,setName]=useState(stay.status==="recognised"?stay.name:""),[target,setTarget]=useState(""),[error,setError]=useState("");
 const coords=pin||stay,suggestions=mapNameSuggestions(coords,regions);
 const saveNew=()=>{try{if(!name.trim())throw Error("Enter a location name.");const id="place:"+(globalThis.crypto?.randomUUID?.()||Date.now());const p={id,name:name.trim(),status:"recognised",radius:50,aliases:[],...(Number.isFinite(coords.lat)&&Number.isFinite(coords.lng)?{lat:coords.lat,lng:coords.lng}:{})};writeLocations(PLACES_KEY,[...getPlaces(localStorage),p]);assign(id)}catch(e){setError(e.message)}};
 return <section className="ft-location-edit ft-adventure-resolver" style={locationActivityTheme(palette)}><strong>Identify or correct this stay</strong>{stay.alternatives?.length>0&&<div className="ft-location-edit"><small>{stay.autoResolved?"Automatically resolved from these records":"Conflicting records for this time"}</small>{stay.alternatives.map(p=><button key={p.id} type="button" disabled={p.status!=="recognised"} onClick={()=>assign(p.id)}>{p.name}{p.status==="recognised"?"":" · Unidentified"}</button>)}</div>}<div className="ft-location-row"><button type="button" disabled={!Number.isFinite(stay.lat)||!Number.isFinite(stay.lng)} onClick={inspect}>Inspect on map</button><button type="button" disabled={!Number.isFinite(stay.lat)||!Number.isFinite(stay.lng)} onClick={pick}>Choose exact pin</button></div>
 {pin&&<small>New pin: {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</small>}
 <label>Use an existing place<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose recognised place</option>{places.filter(p=>p.status==="recognised").map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button type="button" disabled={!target} onClick={()=>assign(target)}>Associate this stay</button>
 <label>Or name a new place<input value={name} onChange={e=>setName(e.target.value)} placeholder="Location name"/></label>
 {suggestions.length>0&&<div className="ft-location-row">{suggestions.map(s=><button type="button" key={s.name} onClick={()=>setName(s.name)}>{s.name} · {s.distance} m</button>)}</div>}
 <button type="button" disabled={!name.trim()} onClick={saveNew}>Save place & associate</button>
 <div className="ft-location-row"><button type="button" onClick={leave}>Leave unchanged</button><button type="button" onClick={ignore}>Hide irrelevant stay</button></div>{error&&<small role="alert">{error}</small>}
 </section>;
}
