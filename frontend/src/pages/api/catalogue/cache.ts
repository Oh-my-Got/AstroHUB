import type {APIRoute} from 'astro';
import {getSecret} from 'astro:env/server';
import {normalizeStreams} from '../../../lib/streams';
import {normalizeConditions} from '../../../lib/conditions';
export const prerender=false;
export const GET:APIRoute=async()=>{
 const headers={'Cache-Control':'no-store'};
 try {
  const base=getSecret('BACKEND_URL');if(!base)throw new Error();
  const result=await fetch(new URL('/api/catalogue/cache',base),{cache:'no-store',signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!result.ok)throw new Error();const data=await result.json();
  let streams=null,conditions=null;
  try {streams=normalizeStreams(data.streams);}catch{/* independent optional source */}
  if(data.conditions&&typeof data.conditions==='object'&&!Array.isArray(data.conditions))conditions=Object.fromEntries(Object.entries(data.conditions).flatMap(([id,value])=>{const row=normalizeConditions(value);return /^[1-9]\d*$/.test(id)&&row?[[id,row]]:[];}));
  return Response.json({streams,conditions},{headers});
 }catch{return Response.json({error:'Cache unavailable'},{status:503,headers});}
};
