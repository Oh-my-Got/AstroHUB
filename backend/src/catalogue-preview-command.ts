import {database} from './database.ts';
import {catalogueLive} from './catalogue-live.ts';
import {cataloguePreviews} from './catalogue-previews.ts';
import {validateCatalogue} from './catalogue-import.ts';
import {isDeepStrictEqual} from 'node:util';
import {mkdirSync,writeFileSync} from 'node:fs';
import type {Prisma} from './generated/prisma/client.ts';

// Targeted, preview-only maintenance. Never creates/re-enables sources or touches feeds.
try {
 const args=process.argv.slice(2);if(args.length>1||args.some(a=>a!=='--apply'))throw Error('Use --apply or no arguments');
 validateCatalogue(catalogueLive);
 const slugs=Object.keys(cataloguePreviews);
 const report=await database.$transaction(async tx=>{
  const rows=await tx.observatory.findMany({where:{slug:{in:slugs}},orderBy:{slug:'asc'}});
  if(rows.length!==slugs.length||rows.some(r=>!r.listed))throw Error('Expected all selected public sources');
  const changes=rows.filter(r=>!isDeepStrictEqual(r.preview,cataloguePreviews[r.slug]));
  if(args.includes('--apply')&&changes.length){
   const dir=new URL('../../test-results/',import.meta.url);mkdirSync(dir,{recursive:true});
   writeFileSync(new URL(`preview-backup-${Date.now()}.json`,dir),JSON.stringify(changes,null,2));
   for(const row of changes)await tx.observatory.update({where:{id:row.id},data:{preview:cataloguePreviews[row.slug] as unknown as Prisma.InputJsonValue}});
  }
  return {applied:args.includes('--apply'),changed:changes.length,slugs:changes.map(r=>r.slug)};
 },{isolationLevel:'Serializable',timeout:15000});
 console.log(JSON.stringify(report));
}finally{await database.$disconnect();}
