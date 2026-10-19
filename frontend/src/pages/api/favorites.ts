import type { APIRoute } from 'astro';
import {authRequest,copyCookies} from '../../lib/account-server';
export const prerender=false;
export const ALL:APIRoute=async ({request})=>{
  const headers=new Headers({'Cache-Control':'private, no-store','Referrer-Policy':'same-origin'});
  if(!['GET','POST'].includes(request.method))return new Response(null,{status:405,headers:{...Object.fromEntries(headers),Allow:'GET, POST'}});
  const enhanced=request.method==='GET'||request.headers.get('Accept')?.includes('application/json');
  let body:string|undefined;
  try {
    if(request.method==='POST') {
      if(!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return new Response(null,{status:415,headers});
      body=await request.text();
      if(new TextEncoder().encode(body).length>16384)return new Response(null,{status:413,headers});
    }
    const result=await authRequest('favorites',request,body);
    copyCookies(result,headers);
    const data=await result.json();
    if(enhanced) {headers.set('Content-Type','application/json');return new Response(JSON.stringify(data),{status:result.status,headers});}
    const form=new URLSearchParams(body);
    const context=new URLSearchParams({returnTo:'/account#favorites'});
    if(form.get('action')==='add' && /^\d+$/.test(form.get('observatoryId')??''))context.set('observatoryId',form.get('observatoryId')!);
    headers.set('Location',result.ok?'/account/#favorites':result.status===401?'/account/?'+context+'#account':'/account/?favoriteError=save_failed#favorites');
    return new Response(null,{status:303,headers});
  } catch {
    if(!enhanced) {headers.set('Location','/account/?favoriteError=save_failed#favorites');return new Response(null,{status:303,headers});}
    headers.set('Content-Type','application/json');
    return new Response(JSON.stringify({error:'service_unavailable'}),{status:503,headers});
  }
};
