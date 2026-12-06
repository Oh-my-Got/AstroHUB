import { database } from './database.ts';
import { AuthError, createSession, lockedSession, requireRecent, rotateSession } from './auth-sessions.ts';
import { hashPassword, normalizeEmail, verifyPassword, validPassword, tokenHash, randomToken } from './auth-crypto.ts';
import { FLOW_TTL_MS } from './auth-config.ts';
import { authReturnContext } from './auth-return.ts';
import type { GoogleIdentity } from './auth-google.ts';
export const isUniqueConflict = (e:unknown) => typeof e==='object' && e!==null && 'code' in e && e.code==='P2002';

export async function passwordAuth(action:string, input:Record<string,string>, token:string|undefined) {
  const email=normalizeEmail(input.email??''), password=input.password??'';
  if (action==='register' && (!email || !validPassword(password) || password!==input.confirm)) throw new AuthError(422,'invalid_registration');
  if (Buffer.byteLength(password)>1024) throw new AuthError(422,'invalid_credentials');
  const user=action==='register'?null:await database.user.findUnique({where:{email:email??''}});
  if (action!=='register' && !await verifyPassword(user?.passwordHash??null,password)) throw new AuthError(401,'invalid_credentials');
  const hash=action==='register'?await hashPassword(password):null;
  const context=authReturnContext(input.returnTo,input.observatoryId);
  try {
    return await database.$transaction(async tx=>{
      const current=await lockedSession(tx,token);
      if (action==='reauth') {
        if (!current || current.user.id!==user?.id) throw new AuthError(401,'sign_in_required');
        await tx.sessionLineage.update({where:{id:current.lineage.id},data:{authenticatedAt:new Date()}});
        return {...await rotateSession(tx,current,new Date(),true),returnTo:'/account/'};
      }
      if (current) throw new AuthError(409,'already_signed_in');
      const owner=action==='register'?await tx.user.create({data:{email:email!,passwordHash:hash}}):user!;
      return {...await createSession(tx,owner.id,context.pendingFavorite?.observatoryId??null),returnTo:context.returnTo};
    });
  } catch(e) {
    if (isUniqueConflict(e)) throw new AuthError(409,'registration_unavailable');
    throw e;
  }
}
export async function setFirstPassword(input:Record<string,string>,token:string|undefined) {
  if (!validPassword(input.password??'') || input.password!==input.confirm) throw new AuthError(422,'invalid_password');
  const hash=await hashPassword(input.password);
  return database.$transaction(async tx=>{
    const current=await lockedSession(tx,token);
    if (!current) throw new AuthError(401,'sign_in_required');
    requireRecent(current);
    const result=await tx.user.updateMany({where:{id:current.user.id,passwordHash:null},data:{passwordHash:hash}});
    if (result.count!==1) throw new AuthError(409,'password_already_set');
    return {...await rotateSession(tx,current,new Date(),true),returnTo:'/account/'};
  });
}
export async function startGoogleFlow(intent:string,input:Record<string,string>,browser:string,token:string|undefined) {
  if (!['login','link','reauth'].includes(intent)) throw new AuthError(400,'invalid_flow');
  const context=authReturnContext(input.returnTo,input.observatoryId);
  await database.authFlow.deleteMany({where:{expiresAt:{lt:new Date()}}});
  return database.$transaction(async tx=>{
    const current=await lockedSession(tx,token);
    if (intent!=='login') {
      if (!current) throw new AuthError(401,'sign_in_required');
      if (intent==='link') {
        const password=input.password??'';
        if(Buffer.byteLength(password)>1024 || !await verifyPassword(current.user.passwordHash,password)) throw new AuthError(401,'invalid_credentials');
        await tx.sessionLineage.update({where:{id:current.lineage.id},data:{authenticatedAt:new Date()}});
      }
      if (intent==='reauth' && !current.user.googleSub) throw new AuthError(409,'google_not_linked');
    }
    const state=randomToken(),nonce=randomToken(),verifier=randomToken();
    await tx.authFlow.create({data:{
      stateHash:tokenHash(state),browserHash:tokenHash(browser),intent,
      targetUserId:current?.user.id??null,targetLineageId:current?.lineage.id??null,
      nonce,verifier,returnTo:context.returnTo,pendingFavoriteId:context.pendingFavorite?.observatoryId??null,
      expiresAt:new Date(Date.now()+FLOW_TTL_MS),
    }});
    return {state,nonce,verifier};
  });
}
export async function consumeGoogleFlow(state:string,browser:string) {
  return database.$transaction(async tx=>{
    const flow=await tx.authFlow.findUnique({where:{stateHash:tokenHash(state)}});
    const result=await tx.authFlow.updateMany({where:{stateHash:tokenHash(state),browserHash:tokenHash(browser),consumedAt:null,expiresAt:{gt:new Date()}},data:{consumedAt:new Date(),nonce:'',verifier:''}});
    if(result.count!==1 || !flow) throw new AuthError(400,'invalid_flow');
    return flow;
  });
}
export type GoogleFlow=Awaited<ReturnType<typeof consumeGoogleFlow>>;
export async function finishGoogleFlow(flow:GoogleFlow,identity:GoogleIdentity,token:string|undefined) {
  // Retry a unique-key race in a fresh transaction; never merge by email.
  for(let attempt=0;attempt<2;attempt++) {
    try { return await database.$transaction(async tx=>{
      const current=await lockedSession(tx,token);
      if(flow.targetUserId!==null && (!current || current.user.id!==flow.targetUserId || current.lineage.id!==flow.targetLineageId)) throw new AuthError(409,'account_changed');
      const authenticatedAt=new Date();
      if(flow.intent==='reauth') {
        if(!current || current.user.googleSub!==identity.sub) throw new AuthError(403,'reauth_failed');
        await tx.sessionLineage.update({where:{id:current.lineage.id},data:{authenticatedAt}});
        return {...await rotateSession(tx,current,new Date(),true),returnTo:'/account/'};
      }
      const owner=await tx.user.findUnique({where:{googleSub:identity.sub}});
      if(flow.intent==='link') {
        if(!current) throw new AuthError(401,'sign_in_required');
        requireRecent(current);
        if((owner && owner.id!==current.user.id) || (current.user.googleSub && current.user.googleSub!==identity.sub)) throw new AuthError(409,'google_conflict');
        const result=await tx.user.updateMany({where:{id:current.user.id,OR:[{googleSub:null},{googleSub:identity.sub}]},data:{googleSub:identity.sub}});
        if(result.count!==1) throw new AuthError(409,'google_conflict');
        return {...await rotateSession(tx,current,new Date(),true),returnTo:'/account/'};
      }
      if(current && (!owner || current.user.id!==owner.id)) throw new AuthError(409,'already_signed_in');
      let user=owner;
      if(!user) {
        const email=normalizeEmail(identity.email??'');
        if(!email || !identity.emailVerified) throw new AuthError(400,'invalid_google_response');
        if(await tx.user.findUnique({where:{email}})) throw new AuthError(409,'google_email_conflict');
        user=await tx.user.create({data:{email,googleSub:identity.sub}});
      }
      if(current) {
        await tx.sessionLineage.update({where:{id:current.lineage.id},data:{...(flow.pendingFavoriteId!==null?{pendingFavoriteId:flow.pendingFavoriteId}:{})}});
        return {...await rotateSession(tx,current,new Date(),true),returnTo:flow.returnTo};
      }
      return {...await createSession(tx,user.id,flow.pendingFavoriteId,new Date(),new Date(0)),returnTo:flow.returnTo};
    }); } catch(e) {
      if(isUniqueConflict(e)) {if(attempt===0) continue;throw new AuthError(409,'google_conflict');}
      throw e;
    }
  }
  throw new AuthError(409,'google_conflict');
}
