import assert from 'node:assert/strict';
import test from 'node:test';
import {createTwitchProvider} from '../src/twitch.ts';
import {createStreamService} from '../src/streams-service.ts';
import {STREAM_TTL_MS} from '../src/streams-model.ts';

const feed=(id,embedRef)=>({id,embedRef,provider:'Twitch',type:'video'});
const json=(value,options)=>Response.json(value,options);
const credentials=()=>({clientId:'fixture-id',clientSecret:'fixture-secret'});

test('batches deduplicated logins and distinguishes live, offline and unrecognized channels',async()=>{
 const requests=[];
 const provider=createTwitchProvider(async (url,options)=>{
  requests.push(url.pathname);
  if(url.pathname==='/oauth2/token'){
   assert.equal(url.search,'');
   assert.equal(options.body.get('grant_type'),'client_credentials');
   assert.equal(options.body.get('client_secret'),'fixture-secret');
   return json({access_token:'fixture-token',expires_in:3600,token_type:'bearer'});
  }
  assert.equal(options.headers.Authorization,'Bearer fixture-token');
  assert.equal(options.headers['Client-Id'],'fixture-id');
  if(url.pathname==='/helix/users'){
   assert.deepEqual(url.searchParams.getAll('login'),['first','second','missing']);
   return json({data:[{id:'1',login:'first',display_name:'First'},{id:'2',login:'second'}]});
  }
  assert.equal(url.searchParams.get('first'),'100');
  assert.deepEqual(url.searchParams.getAll('user_login'),['first','second','missing']);
  return json({data:[{type:'live',user_id:'1',user_login:'first',title:'Night sky',
   thumbnail_url:'https://static-cdn.jtvnw.net/previews-ttv/live_user_first-{width}x{height}.jpg'}]});
 },Date.now,credentials);
 const rows=await Promise.all([provider(feed(1,'First')),provider(feed(2,'second')),provider(feed(3,'missing')),provider(feed(4,'first'))]);
 assert.deepEqual(rows.map(row=>row.status),['live','offline','unknown','live']);
 assert.equal(rows[0].twitch.title,'Night sky');
 assert.match(rows[0].twitch.preview,/-640x360\.jpg$/);
 assert.equal(rows[0].embeddable,null);
 assert.equal(requests.length,3);
});

test('reissues once on a 401 and honors a 429 reset without fabricating an offline result',async()=>{
 let now=1000000,tokens=0,streams=0;
 const provider=createTwitchProvider(async (url,options)=>{
  if(url.pathname==='/oauth2/token')return json({access_token:'token-'+(++tokens),expires_in:3600,token_type:'bearer'});
  if(url.pathname==='/helix/users')return json({data:[{id:'1',login:'first'}]});
  streams++;
  if(options.headers.Authorization==='Bearer token-1')return json({}, {status:401});
  if(streams===3)return json({}, {status:429,headers:{'ratelimit-reset':'1120'}});
  return json({data:[]});
 },()=>now,credentials);
 assert.equal((await provider(feed(1,'first'))).status,'offline');
 assert.equal(tokens,2);
 await assert.rejects(provider(feed(1,'first')),/provider unavailable/);
 now+=119000;
 await assert.rejects(provider(feed(1,'first')),/provider unavailable/);
 assert.equal(streams,3);
 now+=1000;
 assert.equal((await provider(feed(1,'first'))).status,'offline');
 assert.equal(tokens,2);
});

test('provider failures retain stale status but suppress previews and preserve unknown for uncached feeds',async()=>{
 let now=1000000,fail=false;
 const entries=new Map();
 const service=createStreamService({
  async read(id){return entries.get(id)??null;},
  async write(entry){entries.set(entry.feedId,entry);},
 },async()=>{
  if(fail)throw Error('fixture outage');
  return {status:'live',embeddable:null,twitch:{login:'first',displayName:'First',title:'Night sky',
   preview:'https://static-cdn.jtvnw.net/previews-ttv/live_user_first-640x360.jpg'}};
 },()=>now);
 assert.ok((await service.get(feed(1,'first'))).data.twitch.preview);
 now+=STREAM_TTL_MS;
 fail=true;
 const stale=await service.get(feed(1,'first'));
 assert.equal(stale.state,'stale');
 assert.equal(stale.data.status,'live');
 assert.equal(stale.data.twitch.preview,undefined);
 const unknown=await service.get(feed(2,'second'));
 assert.equal(unknown.state,'unavailable');
 assert.equal(unknown.data,null);
});
