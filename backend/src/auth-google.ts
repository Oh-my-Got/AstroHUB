import * as oidc from 'openid-client';
import { AuthError } from './auth-sessions.ts';
export const googleAvailable = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
let configuration: Promise<oidc.Configuration> | undefined;
async function config() {
  if (!googleAvailable()) throw new AuthError(503,'google_unavailable');
  configuration ??= oidc.discovery(new URL('https://accounts.google.com'),process.env.GOOGLE_CLIENT_ID!,process.env.GOOGLE_CLIENT_SECRET!,undefined,
    {timeout:10,execute:[oidc.enableNonRepudiationChecks]}).catch(error => {configuration=undefined;throw error;});
  return configuration;
}
export async function googleAuthorization(state:string, nonce:string, verifier:string, _reauth:boolean) {
  const c=await config();
  return oidc.buildAuthorizationUrl(c,{
    redirect_uri:process.env.FRONTEND_ORIGIN + '/auth/google/callback/',
    scope:'openid email',response_type:'code',state,nonce,
    code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256',
    prompt:'select_account',
  }).href;
}
export interface GoogleIdentity { sub:string; email?:string; emailVerified:boolean; authTime?:number }
export async function exchangeGoogle(url:URL, state:string, nonce:string, verifier:string):Promise<GoogleIdentity> {
  return verifyGoogleCallback(await config(),url,state,nonce,verifier);
}
export async function verifyGoogleCallback(configuration:oidc.Configuration,url:URL,state:string,nonce:string,verifier:string):Promise<GoogleIdentity> {
  oidc.enableNonRepudiationChecks(configuration);
  const tokens=await oidc.authorizationCodeGrant(configuration,url,{
    expectedState:state,expectedNonce:nonce,pkceCodeVerifier:verifier,idTokenExpected:true,
  });
  const claims=tokens.claims();
  if (!claims || typeof claims.sub!=='string' || !claims.sub || claims.sub.length>255) throw new AuthError(400,'invalid_google_response');
  return {sub:claims.sub,email:typeof claims.email==='string'?claims.email:undefined,emailVerified:claims.email_verified===true,authTime:typeof claims.auth_time==='number'?claims.auth_time:undefined};
}
