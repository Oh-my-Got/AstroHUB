import type { APIRoute } from 'astro';
import {authRequest,copyCookies,messages} from '../../../lib/account-server';
export const prerender=false;
export const GET:APIRoute=async ({request,url})=>{
  const headers=new Headers({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
  try {
    const result=await authRequest('google/callback'+url.search,request);
    copyCookies(result,headers);
    const data=await result.json();
    headers.set('Location',result.ok&&typeof data.redirect==='string'?data.redirect:'/account/?authError='+encodeURIComponent(Object.hasOwn(messages,data.error)?data.error:'invalid_flow'));
  } catch {headers.set('Location','/account/?authError=service_unavailable');}
  return new Response(null,{status:303,headers});
};
