import type {APIRoute} from 'astro';
import {proxyStreams} from '../../../../lib/streams-proxy';
export const prerender=false;
export const GET:APIRoute=({params})=>{
 const slug=params.slug;
 if(!slug||slug.length>100||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return Response.json({error:'Invalid slug'},{status:400});
 return proxyStreams(`/api/observatories/${slug}/streams`);
};
