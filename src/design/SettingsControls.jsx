import React from "react";
import {Palette,Map,UserRound,SlidersHorizontal,Filter,ListChecks,Bell,Database,Download,Shield,Info,Sparkles,Trash2,Lightbulb,ChevronDown} from "lucide-react";
import "./SettingsControls.css";
export const SETTINGS_SECTIONS={
 appearance:{title:"Appearance & display",description:"Studio, dark mode and text",Icon:Palette},
 map:{title:"Map & navigation",description:"Views, layout, grid and flowers",Icon:Map},
 profiles:{title:"Profiles",description:"Person window themes",Icon:UserRound},
 toolbar:{title:"Toolbar tools",description:"Floating menu shortcuts",Icon:SlidersHorizontal},
 filters:{title:"People filters",description:"Visible tags and groups",Icon:Filter},
 tasks:{title:"Tasks & planner",description:"Layout, completion and sorting",Icon:ListChecks},
 notifications:{title:"Notifications & shortcuts",description:"Permissions and wellbeing shortcut",Icon:Bell},
 data:{title:"Data, sync & backup",description:"Accounts, locations, recovery and photos",Icon:Database},
 downloads:{title:"Manage downloads",description:"Anatomy, food databases and text recognition",Icon:Download},
 assistant:{title:"Garden assistant",description:"Character, AI provider and keys",Icon:Sparkles},
 security:{title:"Privacy & security",description:"PIN and automatic locking",Icon:Shield},
 developer:{title:"App information",description:"Version, build and diagnostics",Icon:Info},
 future:{title:"Feedback & future updates",description:"Planned features and ideas",Icon:Lightbulb},
 reset:{title:"Reset & remove data",description:"Reset scores, delete records or start again",Icon:Trash2}
};
export function SettingsSectionHeader({section,open,onToggle}){
 const {title,description,Icon}=SETTINGS_SECTIONS[section];
 return <button type="button" className="ft-settings-section-header" data-danger={section==="reset"?"true":undefined} aria-expanded={open} onClick={onToggle}><Icon size="var(--ft-ui-icon,20px)" strokeWidth={1.8} aria-hidden="true"/><span><strong>{title}</strong><small>{description}</small></span><ChevronDown className="ft-settings-chevron" size="var(--ft-ui-icon-small,16px)" aria-hidden="true"/></button>;
}
export function SettingsToggle({label,checked,onChange,disabled=false,help}){
 return <label className="ft-settings-row"><span>{label}{help&&<small>{help}</small>}</span><input type="checkbox" role="switch" className="ft-settings-switch" checked={!!checked} disabled={disabled} onChange={e=>onChange(e.target.checked)}/></label>;
}
export function SettingsRange({label,value,min,max,step=1,unit="",onChange,help}){
 return <label className="ft-settings-range"><span>{label}<output>{value}{unit}</output></span><input type="range" aria-label={label} value={value} min={min} max={max} step={step} onChange={e=>onChange(Number(e.target.value))}/>{help&&<small>{help}</small>}</label>;
}
