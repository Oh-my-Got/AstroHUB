import {getSecret} from 'astro:env/server';
import {normalizeStreams} from './streams';
export async function proxyStreams(path:string){
 const headers={'Cache-Control':'no-store'};
 try {
  const base=getSecret('BACKEND_URL');if(!base)throw new Error();
  const result=await fetch(new URL(path,base),{signal:AbortSignal.timeout(path.startsWith('/api/observatories/')?22000:10000),cache:'no-store',redirect:'error'});
  if(result.status===404)return Response.json({error:'Observatory not found'},{status:404,headers});
  if(!result.ok)throw new Error();
  return Response.json(normalizeStreams(await result.json()),{headers});
 }catch{return Response.json({error:'Stream status unavailable'},{status:503,headers});}
}
