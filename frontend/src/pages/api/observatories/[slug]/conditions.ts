import type {APIRoute} from 'astro';
import {proxyConditions} from '../../../../lib/conditions-proxy';
export const prerender=false;
export const GET:APIRoute=({params})=>{
  const slug=params.slug;
  if(!slug||slug.length>100||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return Response.json({error:'Invalid observatory slug'},{status:400});
  return proxyConditions(`/api/observatories/${slug}/conditions`);
};
