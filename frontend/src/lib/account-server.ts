// Server-only auth bridge. Cookies are forwarded only to the configured backend.
export interface AccountSnapshot {
  user:{id:number;email:string;hasPassword:boolean;hasGoogle:boolean}|null;
  recent:boolean;pendingFavoriteId:number|null;csrf:string;googleAvailable:boolean;
}
export async function authRequest(path:string,request:Request,body?:string) {
  const base=process.env.BACKEND_URL??import.meta.env.BACKEND_URL;
  if(!base)throw new Error('Authentication unavailable');
  const headers=new Headers();
  headers.set('cookie',request.headers.get('cookie')??'');
  if(body!==undefined) {
    headers.set('content-type','application/x-www-form-urlencoded');
    headers.set('origin',request.headers.get('origin')??'');
  }
  return fetch(new URL('/api/auth/'+path,base),{
    method:body===undefined?'GET':'POST',headers,body,redirect:'error',
    signal:AbortSignal.timeout(15000),cache:'no-store',
  });
}
export function copyCookies(source:Response,destination:Headers) {
  for(const cookie of source.headers.getSetCookie())destination.append('Set-Cookie',cookie);
}
export const messages:Record<string,string>={
  invalid_credentials:'Incorrect email or password.',
  invalid_registration:'Enter a valid email and matching passwords of at least 12 characters (maximum 1024 UTF-8 bytes).',
  invalid_password:'Enter matching passwords of at least 12 characters (maximum 1024 UTF-8 bytes).',
  registration_unavailable:'Registration could not be completed. Try signing in or use another email.',
  already_signed_in:'You are already signed in. Log out before switching accounts.',
  sign_in_required:'Please sign in again to continue.',
  csrf_failed:'This form has expired or could not be verified. Reload the page and try again.',
  recent_auth_required:'Confirm your identity below before changing sign-in methods.',
  password_already_set:'A password is already set. Reload to see your current sign-in methods.',
  google_conflict:'This Google account cannot be linked. Sign in with the appropriate account and retry.',
  google_email_conflict:'An account already uses this email. Sign in with its existing method, then explicitly link Google.',
  account_changed:'Your session changed during Google sign-in. Start again from this page.',
  invalid_flow:'This Google sign-in has expired or was already used. Start again.',
  google_cancelled:'Google sign-in was cancelled. You can try again.',
  invalid_google_response:'Google could not confirm the account details. Try again.',
  reauth_failed:'Choose the Google account already linked to this profile and try again.',
  google_not_linked:'Google is not linked to this account.',
  google_unavailable:'Google sign-in is temporarily unavailable. Try again later.',
  rate_limited:'Too many attempts. Wait one minute before trying again.',
  service_unavailable:'Account service is unavailable. Please try again later.',
  invalid_form:'The form could not be read. Reload the page and try again.',
};
