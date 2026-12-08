import {useEffect,useState} from "react";
import {getWatchJournal} from "./watchJournalStorage.js";
import {WATCH_EVENT} from "./watchJournalModel.js";
export function useWatchJournal(){const [state,setState]=useState({entries:[],loading:true,error:""});useEffect(()=>{let live=true,request=0;const read=()=>{const id=++request;getWatchJournal().then(entries=>{if(live&&id===request)setState({entries,loading:false,error:""})}).catch(()=>{if(live&&id===request)setState(s=>({...s,loading:false,error:"Could not read watch journal."}))})};read();window.addEventListener(WATCH_EVENT,read);return()=>{live=false;window.removeEventListener(WATCH_EVENT,read)}},[]);return state;}
