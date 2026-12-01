const active=new Set();
export async function withSyncLock(account,run){if(active.has(account))throw Error('Another sync is running; try again shortly');active.add(account);try{return await run();}finally{active.delete(account);}}
export const syncInProgress=account=>active.has(account);

export const anySyncInProgress=()=>active.size>0;
