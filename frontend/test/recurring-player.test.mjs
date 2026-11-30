import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolvedVideo} from '../src/lib/recurring-player.ts';
import {normalizeStreams} from '../src/lib/streams.ts';
const now=Date.now();
const row={feedId:1,state:'success',data:{status:'live',embeddable:true,videoId:'abcdefghijk'},checkedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now-1000+900000).toISOString()};
test('only fresh verified live references reach the player',()=>{
 assert.equal(resolvedVideo(normalizeStreams([row])[0],now),'abcdefghijk');
 for(const changed of [{...row,state:'stale'},{...row,state:'unavailable'},{...row,expiresAt:new Date(now-1).toISOString()},
  ...['offline','scheduled','unknown'].map(status=>({...row,data:{...row.data,status}})),{...row,data:{...row.data,embeddable:false}}])assert.equal(resolvedVideo(changed,now),null);
 assert.throws(()=>normalizeStreams([{...row,data:{...row.data,videoId:'https://evil.example/'}}]));
});
