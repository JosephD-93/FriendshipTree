import React,{useEffect,useState} from 'react';
import ReactDOM from 'react-dom/client';
import {Capacitor} from '@capacitor/core';
import {Preferences} from '@capacitor/preferences';
import {hydrateDrinkPresets} from './design/drinkPresets.js';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

import App from './App.jsx';
import {useExerciseControlsImport} from './design/exerciseControls.js';
import {ProtectedSymptomShortcut} from './design/SymptomDaily.jsx';
import {initialiseNetworkPolicy} from './design/travelNetwork.js';
import {installLocationRecorder} from './design/locationRecorder.js';
import {installLocationInference} from './design/locationInferenceStore.js';
import {applyPendingRestore} from './services/restoreJournal.js';
import WellbeingStack from './wellbeing/WellbeingStack.jsx';
import './index.css';

function findDailyPlannerRoot(){
  const all=[...document.querySelectorAll('body *')];
  const title=all.find(el=>el.childElementCount===0&&el.textContent?.trim()==='Daily planner');
  if(!title)return null;
  let node=title;
  while(node&&node!==document.body){
    const text=node.textContent||'';
    if(text.includes('00:00')&&text.includes('23:00'))return node;
    node=node.parentElement;
  }
  return null;
}

function setPlannerPageIsolation(planner,enabled){
  const page=planner?.parentElement;
  if(!page)return;
  [...page.children].forEach(child=>{
    if(child===planner)return;
    if(enabled){
      if(!child.hasAttribute('data-ft-planner-old-display')) child.setAttribute('data-ft-planner-old-display',child.style.display||'');
      child.style.display='none';
      child.setAttribute('data-ft-hidden-behind-planner','true');
    }else if(child.hasAttribute('data-ft-hidden-behind-planner')){
      child.style.display=child.getAttribute('data-ft-planner-old-display')||'';
      child.removeAttribute('data-ft-planner-old-display');
      child.removeAttribute('data-ft-hidden-behind-planner');
    }
  });
}

function FriendshipTreeRoot(){
  useExerciseControlsImport();
  const [wellbeingOpen,setWellbeingOpen]=useState(false);
  const [showWellbeingShortcut,setShowWellbeingShortcut]=useState(()=>{try{return localStorage.getItem("ft_wellbeing_shortcut_v1")==="true"}catch{return false}});
  const changeWellbeingShortcut=enabled=>{setShowWellbeingShortcut(enabled);if(!enabled)setWellbeingOpen(false);try{localStorage.setItem("ft_wellbeing_shortcut_v1",String(enabled))}catch{}};
  const [plannerOpen,setPlannerOpen]=useState(false);

  useEffect(()=>{
    let active=null;
    const apply=()=>{
      const planner=findDailyPlannerRoot();
      if(planner===active)return;
      if(active){
        setPlannerPageIsolation(active,false);
        active.removeAttribute('data-ft-isolated-planner');
        active.style.cssText=active.dataset.ftOldStyle||'';
        delete active.dataset.ftOldStyle;
      }
      active=planner;
      setPlannerOpen(Boolean(planner));
      document.documentElement.classList.toggle('ft-daily-planner-open',Boolean(planner));
      document.body.classList.toggle('ft-daily-planner-open',Boolean(planner));
      if(planner){
        setPlannerPageIsolation(planner,true);
        planner.dataset.ftOldStyle=planner.getAttribute('style')||'';
        planner.setAttribute('data-ft-isolated-planner','true');
        Object.assign(planner.style,{position:'relative',inset:'auto',zIndex:'auto',width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',margin:'0',paddingBottom:'calc(72px + env(safe-area-inset-bottom,0px))',boxSizing:'border-box',overflowX:'hidden',overflowY:'auto',overscrollBehavior:'contain',background:'var(--ft-planner-bg,#07101f)',touchAction:'pan-y'});
      }
    };
    apply();
    const observer=new MutationObserver(()=>requestAnimationFrame(apply));
    observer.observe(document.getElementById('root'),{childList:true,subtree:true});
    return()=>{
      observer.disconnect();
      if(active)setPlannerPageIsolation(active,false);
      document.documentElement.classList.remove('ft-daily-planner-open');
      document.body.classList.remove('ft-daily-planner-open');
    };
  },[]);

  return <>
    <App showWellbeingShortcut={showWellbeingShortcut} onWellbeingShortcutChange={changeWellbeingShortcut}/>
    <ProtectedSymptomShortcut/>
    {showWellbeingShortcut&&!plannerOpen&&<button
      aria-label="Open Mind Body Soul wellbeing view"
      onClick={()=>setWellbeingOpen(true)}
      style={{position:'fixed',right:14,bottom:'calc(78px + env(safe-area-inset-bottom,0px))',zIndex:145,width:48,height:48,borderRadius:'50%',border:'2px solid rgba(255,255,255,.75)',background:'#7c3aed',color:'white',boxShadow:'0 5px 18px rgba(0,0,0,.35)',fontSize:20,fontWeight:900}}
    >✦</button>}
    {showWellbeingShortcut&&wellbeingOpen&&<div style={{position:'fixed',inset:0,zIndex:300,overflowY:'auto',background:'#07101f',color:'#e2e8f0',paddingTop:'env(safe-area-inset-top,0px)',paddingBottom:'env(safe-area-inset-bottom,0px)'}}>
      <header style={{position:'sticky',top:0,zIndex:2,display:'flex',alignItems:'center',gap:10,padding:'10px 12px',background:'rgba(7,16,31,.96)',borderBottom:'1px solid #334155'}}>
        <button onClick={()=>setWellbeingOpen(false)} style={{width:38,height:38,borderRadius:'50%',border:'1px solid #475569',background:'#0f172a',color:'white',fontSize:20}}>‹</button>
        <div><strong style={{display:'block'}}>Wellbeing</strong><span style={{fontSize:11,opacity:.6}}>Mind · Body · Soul</span></div>
      </header>
      <WellbeingStack />
    </div>}
  </>;
}



async function confirmAppReady() {
  try {
    const result = await CapacitorUpdater.notifyAppReady();
    console.log('[Capgo] notifyAppReady succeeded:', result);
  } catch (error) {
    console.error('[Capgo] notifyAppReady failed:', error);
  }
}

async function boot(){
  const root=document.getElementById('root');
  try{
    const message=await applyPendingRestore();
    if(message)window.alert(message);
    if(Capacitor.isNativePlatform()){try{await hydrateDrinkPresets(localStorage,Preferences)}catch(error){console.warn("Drink preset protection unavailable",error)}}
    try{await initialiseNetworkPolicy()}catch(error){console.warn('Native data policy unavailable',error)}
    installLocationRecorder();installLocationInference();
    ReactDOM.createRoot(root).render(<FriendshipTreeRoot />);
    confirmAppReady();
  }catch(error){
    root.textContent="";
    const p=document.createElement("p");p.textContent="Restore recovery could not finish. Your recovery journal has been kept. Restart to retry. "+(error?.message||String(error));root.appendChild(p);
    const button=document.createElement("button");button.textContent="Retry recovery";button.onclick=()=>window.location.reload();root.appendChild(button);
  }
}
boot();
