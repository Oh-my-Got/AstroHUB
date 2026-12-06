import { database } from './database.ts';
import { AuthError, lockedSession } from './auth-sessions.ts';

export async function listFavorites(token:string|undefined) {
  return database.$transaction(async tx=>{
    const session=await lockedSession(tx,token);
    if(!session)throw new AuthError(401,'sign_in_required');
    // One owner-scoped query for all card data; never invoke providers/cache refresh.
    const observatories=await tx.$queryRaw<Array<{id:number;slug:string;name:string;country:string;latitude:number;longitude:number;cameraLabel:string|null;preview:unknown;knownFeedTypes:string[];sourceSummaries:Array<{title:string;provider:string;type:string}>}>>`
      SELECT o.id,o.slug,o.name,o.country,o.latitude,o.longitude,o.camera_label AS "cameraLabel",o.preview,
        COALESCE(array_agg(DISTINCT feeds.type::text) FILTER (WHERE feeds.enabled), ARRAY[]::text[]) AS "knownFeedTypes",
        COALESCE(jsonb_agg(jsonb_build_object('title',feeds.title,'provider',feeds.provider,'type',feeds.type) ORDER BY feeds.id) FILTER (WHERE feeds.enabled), '[]'::jsonb) AS "sourceSummaries"
      FROM favorites f JOIN observatories o ON o.id=f.observatory_id
      LEFT JOIN feeds ON feeds.observatory_id=o.id
      WHERE f.user_id=${session.user.id}
      GROUP BY o.id,f.created_at,f.observatory_id
      ORDER BY f.created_at DESC,f.observatory_id ASC`;
    return {userId:session.user.id,observatories,ids:observatories.map(o=>o.id)};
  });
}
export async function changeFavorite(token:string|undefined,action:string,value:string|undefined,expectedUserId:string) {
  if(!['add','remove','pending'].includes(action))throw new AuthError(400,'invalid_form');
  if(action!=='pending' && (!value || !/^[1-9][0-9]{0,9}$/.test(value) || Number(value)>2147483647))throw new AuthError(422,'invalid_observatory');
  return database.$transaction(async tx=>{
    const session=await lockedSession(tx,token);
    if(!session)throw new AuthError(401,'sign_in_required');
    if(!/^[1-9][0-9]{0,9}$/.test(expectedUserId??'') || Number(expectedUserId)>2147483647)throw new AuthError(400,'invalid_form');
    // A precondition, never an authorization source. Check under the same lineage
    // lock as the write, so logout/revocation cannot race a separate identity read.
    if(session.user.id!==Number(expectedUserId))throw new AuthError(409,'account_changed');
    const id=action==='pending'?session.lineage.pendingFavoriteId:Number(value);
    if(id===null)return {userId:session.user.id,saved:false,missing:false};
    if(action==='remove') {
      await tx.favorite.deleteMany({where:{userId:session.user.id,observatoryId:id}});
    } else {
      // INSERT SELECT validates existence and handles concurrent duplicate adds atomically.
      const changed=await tx.$executeRaw`INSERT INTO favorites (user_id,observatory_id)
        SELECT ${session.user.id},id FROM observatories WHERE id=${id}
        ON CONFLICT (user_id,observatory_id) DO NOTHING`;
      if(!changed && !await tx.favorite.findUnique({where:{userId_observatoryId:{userId:session.user.id,observatoryId:id}}})) {
        if(action!=='pending')throw new AuthError(404,'observatory_unavailable');
        await tx.sessionLineage.update({where:{id:session.lineage.id},data:{pendingFavoriteId:null}});
        return {userId:session.user.id,saved:false,missing:true};
      }
    }
    if(action==='pending' || session.lineage.pendingFavoriteId===id)
      await tx.sessionLineage.update({where:{id:session.lineage.id},data:{pendingFavoriteId:null}});
    return {userId:session.user.id,saved:action!=='remove',missing:false};
  });
}
