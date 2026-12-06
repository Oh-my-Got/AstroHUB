import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFormBody,BodyTooLargeError,FORM_BODY_LIMIT} from '../src/lib/request-body.ts';

test('declared oversize rejects without pulling the body',async()=>{
 let reads=0;
 const body=new ReadableStream({pull(){reads++;}},{highWaterMark:0});
 await assert.rejects(readFormBody(new Request('http://localhost',{method:'POST',body,duplex:'half',headers:{'content-length':String(FORM_BODY_LIMIT+1)}})),BodyTooLargeError);
 assert.equal(reads,0);
});
test('chunked oversize cancels before retaining or requesting further chunks',async()=>{
 let reads=0,cancelled=false;
 const body=new ReadableStream({pull(controller){reads++;controller.enqueue(new Uint8Array(8192));},cancel(){cancelled=true;}},{highWaterMark:0});
 await assert.rejects(readFormBody(new Request('http://localhost',{method:'POST',body,duplex:'half'})),BodyTooLargeError);
 assert.equal(reads,3);assert.equal(cancelled,true);
});
test('exact byte boundary and split UTF-8 are preserved',async()=>{
 const text='é'.repeat(FORM_BODY_LIMIT/2),bytes=new TextEncoder().encode(text);
 const body=new ReadableStream({start(c){c.enqueue(bytes.slice(0,1));c.enqueue(bytes.slice(1));c.close();}});
 assert.equal(await readFormBody(new Request('http://localhost',{method:'POST',body,duplex:'half'})),text);
 assert.equal(await readFormBody(new Request('http://localhost')),'');
});
