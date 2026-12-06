import { safeReturnTarget } from './auth-return.ts';
import { listFavorites, changeFavorite } from './favorites.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomToken, validToken, tokenHash, equalToken } from './auth-crypto.ts';
import { AuthError, readSession, revokeSession } from './auth-sessions.ts';
import { passwordAuth, setFirstPassword, startGoogleFlow, consumeGoogleFlow, finishGoogleFlow } from './auth-service.ts';
import { googleAvailable, googleAuthorization, exchangeGoogle } from './auth-google.ts';
import { SESSION_TTL_MS } from './auth-config.ts';
const origin=process.env.FRONTEND_ORIGIN!;
const secure=new URL(origin).protocol==='https:';
if(process.env.NODE_ENV==='production' && !secure) throw new Error('Production authentication requires HTTPS FRONTEND_ORIGIN');
const sessionName=secure?'__Host-astro_session':'astro_session';
const browserName=secure?'__Host-astro_browser':'astro_browser';
const suffix='; Path=/; HttpOnly; SameSite=Lax'+(secure?'; Secure':'');
function cookies(request:IncomingMessage) {
  const result:Record<string,string>={};
  for(const pair of (request.headers.cookie??'').split(';')) {
    const index=pair.indexOf('='); if(index<0) continue;
    const name=pair.slice(0,index).trim();
    if(Object.hasOwn(result,name)) result[name]=''; else result[name]=pair.slice(index+1);
  }
  return result;
}
function appendCookie(response:ServerResponse,value:string) {
  const old=response.getHeader('Set-Cookie');
  response.setHeader('Set-Cookie',[...(Array.isArray(old)?old:old?[String(old)]:[]),value]);
}
function setSession(response:ServerResponse,session:{token:string;expiresAt:Date}) {
  appendCookie(response,sessionName+'='+session.token+suffix+'; Max-Age='+Math.max(0,Math.floor((session.expiresAt.getTime()-Date.now())/1000)));
}
function json(response:ServerResponse,status:number,data:unknown) {response.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});response.end(JSON.stringify(data));}
const buckets=new Map<string,{count:number;expires:number}>();
function rateLimit(key:string) {
  const now=Date.now();
  for(const [k,v] of buckets) if(v.expires<=now) buckets.delete(k);
  const bucket=buckets.get(key);
  if(bucket) {if(++bucket.count>60) throw new AuthError(429,'rate_limited');}
  else {if(buckets.size>=10000) throw new AuthError(429,'rate_limited');buckets.set(key,{count:1,expires:now+60_000});}
}
async function body(request:IncomingMessage) {
  if(!request.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) throw new AuthError(415,'invalid_form');
  const chunks:Buffer[]=[];let size=0;
  for await(const chunk of request) {size+=chunk.length;if(size>16_384)throw new AuthError(413,'invalid_form');chunks.push(chunk);}
  const values=new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  const result:Record<string,string>={};
  for(const [key,value] of values) {if(Object.hasOwn(result,key))throw new AuthError(400,'invalid_form');result[key]=value;}
  return result;
}
export async function handleAuth(request:IncomingMessage,response:ServerResponse,pathname:string):Promise<boolean> {
  if(!pathname.startsWith('/api/auth/')) return false;
  response.setHeader('Cache-Control','private, no-store');
  response.setHeader('Referrer-Policy','no-referrer');
  const jar=cookies(request),token=jar[sessionName];
  const action=pathname.slice('/api/auth/'.length);
  try {
    if(action==='session' || (action==='favorites' && request.method==='GET')) {
      if(request.method!=='GET')throw new AuthError(405,'method_not_allowed');
      const session=await readSession(token);
      if(token && !session)appendCookie(response,sessionName+'='+suffix+'; Max-Age=0');
      if(session?.replacement)setSession(response,session.replacement);
      let browser=jar[browserName];
      if(!validToken(browser)) {browser=randomToken();appendCookie(response,browserName+'='+browser+suffix+'; Max-Age='+SESSION_TTL_MS/1000);}
      if(action==='favorites') {json(response,200,{...await listFavorites(token),csrf:tokenHash('csrf:'+browser)});return true;}
      json(response,200,{user:session?.user??null,recent:session?.recent??false,pendingFavoriteId:session?.pendingFavoriteId??null,csrf:tokenHash('csrf:'+browser),googleAvailable:googleAvailable()});
      return true;
    }
    rateLimit(request.socket.remoteAddress??'unknown');
    if(action==='google/callback') {
      if(request.method!=='GET')throw new AuthError(405,'method_not_allowed');
      const url=new URL(request.url!,origin);
      const state=url.searchParams.get('state');
      if(!validToken(state) || !validToken(jar[browserName]))throw new AuthError(400,'invalid_flow');
      const flow=await consumeGoogleFlow(state,jar[browserName]);
      if(url.searchParams.get('error'))throw new AuthError(400,'google_cancelled');
      let identity;
      try {
        const callback=new URL('/auth/google/callback/',origin);callback.search=url.search;
        identity=await exchangeGoogle(callback,state,flow.nonce,flow.verifier);
      } catch(e) {if(e instanceof AuthError)throw e;throw new AuthError(503,'google_unavailable');}
      const result=await finishGoogleFlow(flow,identity,token);setSession(response,result);
      json(response,200,{redirect:await finishPending(result.token,result.returnTo)});return true;
    }
    if(request.method!=='POST')throw new AuthError(405,'method_not_allowed');
    if(request.headers.origin!==origin)throw new AuthError(403,'csrf_failed');
    const input=await body(request);
    if(!validToken(jar[browserName]) || !equalToken(input.csrf??'',tokenHash('csrf:'+jar[browserName])))throw new AuthError(403,'csrf_failed');
    if(action==='favorites') {
      json(response,200,await changeFavorite(token,input.action,input.observatoryId,input.expectedUserId));return true;
    }
    if(action==='logout') {
      await revokeSession(token);appendCookie(response,sessionName+'='+suffix+'; Max-Age=0');
      json(response,200,{redirect:'/account/'});return true;
    }
    if(['login','register','reauth'].includes(action)) {
      const result=await passwordAuth(action,input,token);setSession(response,result);
      json(response,200,{redirect:await finishPending(result.token,result.returnTo)});return true;
    }
    if(action==='password') {
      const result=await setFirstPassword(input,token);setSession(response,result);
      json(response,200,{redirect:result.returnTo});return true;
    }
    if(action==='google') {
      if(!googleAvailable())throw new AuthError(503,'google_unavailable');
      const intent=input.intent??'login';
      const flow=await startGoogleFlow(intent,input,jar[browserName],token);
      let redirect:string;
      try {redirect=await googleAuthorization(flow.state,flow.nonce,flow.verifier);}
      catch {throw new AuthError(503,'google_unavailable');}
      json(response,200,{redirect});return true;
    }
    throw new AuthError(404,'not_found');
  } catch(e) {
    const status=e instanceof AuthError?e.status:503,code=e instanceof AuthError?e.code:'service_unavailable';
    if(status===429)response.setHeader('Retry-After','60');
    if(status===405)response.setHeader('Allow',action==='session'||action==='google/callback'?'GET':'POST');
    json(response,status,{error:code});return true;
  }
}

// Auth has already succeeded. A failed save must not turn login into a false failure.
async function finishPending(token:string,returnTo:string) {
  try {
    const session=await readSession(token);
    const result=await changeFavorite(token,'pending',undefined,String(session?.user.id??''));
    return result.missing?'/account/?favoriteError=observatory_unavailable#favorites':safeReturnTarget(returnTo);
  } catch {return '/account/?favoriteError=save_failed#favorites';}
}
