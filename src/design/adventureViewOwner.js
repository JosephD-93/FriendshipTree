// One visible Adventure portal across all calendar entry points.
export function createAdventureOwner(){let active=null;const listeners=new Set();const emit=()=>{for(const fn of [...listeners])fn()};return {subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},snapshot:()=>active?.id??null,claim(id,close){if(active?.id===id)return;const previous=active;active={id,close};emit();if(previous)previous.close?.()},release(id){if(active?.id!==id)return;active=null;emit()}}}
export const adventureOwner=createAdventureOwner();
