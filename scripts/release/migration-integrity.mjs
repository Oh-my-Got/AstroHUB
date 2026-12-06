import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import pg from './source/backend/node_modules/pg/lib/index.js';
const db=new pg.Client({connectionString:'postgresql://phase_e@127.0.0.1:55440/phase_hr'});await db.connect();
try{
 const rows=(await db.query('SELECT migration_name,checksum,finished_at,rolled_back_at FROM _prisma_migrations ORDER BY migration_name')).rows;
 assert.equal(rows.length,8);
 for(const r of rows){assert.ok(r.finished_at);assert.equal(r.rolled_back_at,null);assert.equal(r.checksum,createHash('sha256').update(readFileSync(new URL('source/backend/prisma/migrations/'+r.migration_name+'/migration.sql',import.meta.url))).digest('hex'));}
 const foreignKeys=(await db.query("SELECT conname,confupdtype,confdeltype,convalidated FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace ORDER BY conname")).rows;
 assert.equal(foreignKeys.length,7);assert.ok(foreignKeys.every(r=>r.convalidated&&r.confupdtype==='a'&&r.confdeltype==='c'));
 writeFileSync(new URL('migration-integrity.json',import.meta.url),JSON.stringify({applied:rows.length,checksumsMatch:true,foreignKeys},null,2));
 console.log('Eight applied migration checksums match; seven foreign keys validated, ON DELETE CASCADE / ON UPDATE NO ACTION');
}finally{await db.end();}
