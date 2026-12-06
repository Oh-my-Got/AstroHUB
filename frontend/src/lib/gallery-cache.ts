export type CacheUpdate = {ok:true;value:unknown} | {ok:false};
/** Shared single-flight reads; every completed refresh reaches both consumers. */
export function createGalleryCacheReader(read: () => Promise<unknown>) {
  let task: Promise<unknown> | undefined;
  let pending = false;
  const listeners=new Set<(update:CacheUpdate)=>void>();
  const publish=(update:CacheUpdate)=>{
    for(const listener of listeners){
      try{listener(update);}catch{/* One consumer must not discard the other's enrichment. */}
    }
  };
  return {
    subscribe(listener:(update:CacheUpdate)=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};},
    load(retry = false): Promise<unknown> {
      if (retry && !pending) task = undefined;
      if (!task) {
        pending = true;
        task = Promise.resolve().then(read).then(value=>{publish({ok:true,value});return value;},error=>{publish({ok:false});throw error;}).finally(() => { pending = false; });
      }
      return task;
    },
  };
}
