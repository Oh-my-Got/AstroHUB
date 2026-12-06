const original=globalThis.fetch;
globalThis.fetch=(input,init)=>{
 const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
 if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))return Promise.resolve(new Response('{}',{status:503,headers:{'content-type':'application/json'}}));
 return original(input,init);
};
