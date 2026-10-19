import assert from 'node:assert/strict';
import {test} from 'node:test';
import {generateKeyPairSync,sign} from 'node:crypto';
import * as oidc from 'openid-client';
import {verifyGoogleCallback} from '../src/auth-google.ts';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const other=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'};
const issuer='https://accounts.google.com',clientId='local-test-client';
const state=oidc.randomState(),nonce=oidc.randomNonce(),verifier=oidc.randomPKCECodeVerifier();
const callback=new URL('http://127.0.0.1/auth/google/callback/?code=local-test&state='+state);
function jwt(changes={},wrongKey=false) {
 const now=Math.floor(Date.now()/1000);
 const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const input=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:issuer,aud:clientId,sub:'stable-sub',iat:now,exp:now+300,nonce,email:'test@example.test',email_verified:true,...changes});
 return input+'.'+sign('RSA-SHA256',Buffer.from(input),wrongKey?other.privateKey:privateKey).toString('base64url');
}
function config(token) {
 const c=new oidc.Configuration({issuer,authorization_endpoint:issuer+'/auth',token_endpoint:issuer+'/token',jwks_uri:issuer+'/keys'},clientId,'local-test-secret');
 let sentVerifier=false;
 c[oidc.customFetch]=async(url,options)=>{
  if(url.endsWith('/keys'))return Response.json({keys:[jwk]});
  assert.ok(url.endsWith('/token'));
  const body=new URLSearchParams(options.body);
  assert.equal(body.get('code_verifier'),verifier);sentVerifier=true;
  return Response.json({access_token:'not-persisted',token_type:'Bearer',id_token:token});
 };
 return {c,check(){assert.equal(sentVerifier,true);}};
}
test('Google callback validates signature, issuer, audience, expiration, nonce, state and PKCE',async()=>{
 const good=config(jwt());
 const identity=await verifyGoogleCallback(good.c,callback,state,nonce,verifier);
 good.check();assert.equal(identity.sub,'stable-sub');assert.equal(identity.emailVerified,true);
 for(const [changes,wrongKey] of [[{iss:'https://evil.test'},false],[{aud:'other'},false],[{exp:1},false],[{nonce:'wrong'},false],[{},true]]) {
  await assert.rejects(()=>verifyGoogleCallback(config(jwt(changes,wrongKey)).c,callback,state,nonce,verifier));
 }
 await assert.rejects(()=>verifyGoogleCallback(config(jwt()).c,callback,'incorrect-state',nonce,verifier));
});

