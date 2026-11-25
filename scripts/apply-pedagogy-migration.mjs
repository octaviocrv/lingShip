import { readFileSync } from 'node:fs';
const ref = process.env.SUPABASE_PROJECT_REF;
const token = process.env.SUPABASE_ACCESS_TOKEN;
if(!ref || !token) throw new Error('Credenciais de migração ausentes.');
async function query(sql) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({query:sql})});
  if(!response.ok) throw new Error(`Falha de migração: HTTP ${response.status}`);
  return response.json();
}
for(const [version,name] of [['20261127000100','conteudos'],['20261128000000','gestao_pedagogica']]) {
  const existing = await query(`select version from supabase_migrations.schema_migrations where version = '${version}'`);
  if(existing.length) { console.log(`Migração ${name} já aplicada.`); continue; }
  const sql = readFileSync(new URL(`../supabase/migrations/${version}_${name}.sql`,import.meta.url),'utf8');
  await query(`begin; ${sql}\n insert into supabase_migrations.schema_migrations(version,name,statements) values ('${version}','${name}',ARRAY['Aplicada pelo fluxo pedagógico']); commit;`);
  console.log(`Migração ${name} aplicada em transação.`);
}
console.log(JSON.stringify(await query("select conrelid::regclass::text as tabela, conname, confdeltype as exclusao from pg_constraint where contype='f' and confrelid='public.sessions'::regclass")));
