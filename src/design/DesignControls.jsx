import React from "react";
import {DESIGN_SCALE,designVariables,onColour} from "./appearance.js";
import DesignIcon from "./DesignIcon.jsx";
import "./DesignControls.css";
export function surfaceStyle(p,{frame=false,panel=false}={}){
 return {...designVariables(p),background:frame?p.frame:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:panel?DESIGN_SCALE.radiusPanel:DESIGN_SCALE.radiusCard,padding:DESIGN_SCALE.spaceLarge};
}
export function controlStyle(p,{primary=false,selected=false,compact=false}={}){
 return {background:primary?p.accent:p.surface,color:primary?onColour(p.accent):p.text,border:"1px solid "+(selected?p.accent:p.grid),borderRadius:DESIGN_SCALE.radiusButton,minHeight:compact?32:DESIGN_SCALE.touch,padding:"6px 10px",fontSize:DESIGN_SCALE.body};
}
export function DesignCard({palette,frame=false,style,children,...props}){
 return <section {...props} style={{...surfaceStyle(palette,{frame}),...style}}>{children}</section>;
}
export function DesignButton({palette,primary=false,selected=false,compact=false,style,children,type="button",...props}){
 return <button {...props} type={type} className={["ft-design-button",props.className].filter(Boolean).join(" ")} style={{...controlStyle(palette,{primary,selected,compact}),...style}}>{children}</button>;
}
export function DesignDialogHeader({palette,title,onClose}){
 return <header className="ft-design-dialog-header"><strong>{title}</strong><DesignButton palette={palette} aria-label="Close" onClick={onClose} style={{width:DESIGN_SCALE.touch,padding:0,flexShrink:0}}><DesignIcon name="close"/></DesignButton></header>;
}
