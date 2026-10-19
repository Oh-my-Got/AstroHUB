import {createGalleryCacheReader} from './gallery-cache';
export const catalogueCache=createGalleryCacheReader(async()=>{
 const response=await fetch('/api/catalogue/cache/',{cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!response.ok)throw new Error('Cache unavailable');
 return response.json();
});
