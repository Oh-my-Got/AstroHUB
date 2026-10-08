import {getSecret} from 'astro:env/server';
import {normalizeConditions} from './conditions';
export async function proxyConditions(path:string,batch=false):Promise<Response>{
  try{
    const base=getSecret('BACKEND_URL');if(!base)throw new Error();
    const upstream=await fetch(new URL(path,base),{signal:AbortSignal.timeout(8000),cache:'no-store',redirect:'error'});
    if(upstream.status===404)return Response.json({error:'Observatory not found'},{status:404,headers:{'Cache-Control':'no-store'}});
    if(!upstream.ok)throw new Error();
    const body:unknown=await upstream.json();
    if(batch){
      if(!body||typeof body!=='object'||Array.isArray(body)||!Object.keys(body).every(id=>/^[1-9]\d*$/.test(id)))throw new Error();
      const normalized=Object.fromEntries(Object.entries(body).filter(([id])=>/^[1-9]\d*$/.test(id)).flatMap(([id,value])=>{const state=normalizeConditions(value);return state?[[id,state]]:[];}));
      return Response.json(normalized,{headers:{'Cache-Control':'no-store'}});
    }
    const normalized=normalizeConditions(body);if(!normalized)throw new Error();
    return Response.json(normalized,{headers:{'Cache-Control':'no-store'}});
  }catch{return Response.json({error:'Conditions unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
