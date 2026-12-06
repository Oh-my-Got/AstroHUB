import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import pg from './source/backend/node_modules/pg/lib/index.js';
import {catalogueLive,retiredCatalogueSlugs} from './source/backend/src/catalogue-live.ts';
const url=process.env.DATABASE_URL;
assert.ok(['postgresql://phase_e@127.0.0.1:55440/phase_hr','postgresql://phase_e@127.0.0.1:55440/phase_hr_restore'].includes(url));
const client=new pg.Client({connectionString:url});await client.connect();
try {
 if(process.argv[2]==='prepare') {
  const rows=(await client.query('SELECT slug,country FROM observatories WHERE listed ORDER BY slug')).rows;
  assert.deepEqual(rows.map(r=>r.slug),catalogueLive.map(r=>r.slug).sort());
  assert.equal(new Set(rows.map(r=>r.country)).size,13);
  assert.ok(!rows.some(r=>retiredCatalogueSlugs.includes(r.slug)));
  const counts=(await client.query('SELECT type,count(*)::int AS count FROM feeds GROUP BY type ORDER BY type')).rows;
  assert.deepEqual(counts,[{type:'video',count:21},{type:'external',count:18}]);
  const migrations=(await client.query('SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name')).rows;
  assert.equal(migrations.length,8);
  await client.query("INSERT INTO users(email,google_sub,updated_at) VALUES ('phase-h-backup@example.test','phase-h-backup',now())");
  await client.query("INSERT INTO favorites(user_id,observatory_id) SELECT u.id,o.id FROM users u,observatories o WHERE u.email='phase-h-backup@example.test' AND o.slug='cfht'");
  await client.query("INSERT INTO session_lineages(id,user_id,expires_at,authenticated_at) SELECT '00000000-0000-4000-8000-000000000001',id,now()+interval '90 days',now() FROM users WHERE email='phase-h-backup@example.test'");
  await client.query("INSERT INTO session_tokens(token_hash,lineage_id) VALUES (repeat('a',64),'00000000-0000-4000-8000-000000000001')");
  writeFileSync(new URL('catalogue-integrity.json',import.meta.url),JSON.stringify({listed:rows.length,countries:13,feeds:counts,migrations,retiredListed:0},null,2));
 }
 const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(r=>r.tablename);
 const snapshot={};
 for(const table of tables){assert.match(table,/^[a-z_]+$/);const rows=(await client.query(`SELECT row_to_json(t)::text AS row FROM "${table}" t ORDER BY row_to_json(t)::text`)).rows.map(r=>r.row);snapshot[table]={rows:rows.length,sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};}
 const constraints=(await client.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY conname")).rows;
 const sequences=(await client.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows;
 const result={tables:snapshot,constraints,sequences};
 if(process.argv[2]==='restore') {
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('backup-snapshot.json',import.meta.url))));
  writeFileSync(new URL('restore-verification.json',import.meta.url),JSON.stringify({matched:true,tables:tables.length,constraints:constraints.length,sequences:sequences.length},null,2));
 } else writeFileSync(new URL('backup-snapshot.json',import.meta.url),JSON.stringify(result,null,2));
 console.log('Database verification passed:',process.argv[2],tables.length,'tables');
} finally {await client.end();}
