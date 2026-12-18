/**
 * Teste das migrações e das políticas RLS SEM precisar de Docker nem de conta no Supabase.
 * Usa PGlite (Postgres em WASM) com um mínimo do schema `auth` do Supabase simulado.
 *
 *   npm run db:test
 *
 * Ele NÃO substitui um teste no Supabase real (Auth, Storage e a configuração do projeto não
 * existem aqui), mas pega erro de SQL e vazamento de dados entre alunos antes de qualquer deploy.
 */
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const db = new PGlite();

// ---- mínimo do ambiente Supabase -----------------------------------------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    email_confirmed_at timestamptz,
    created_at timestamptz not null default now(),
    last_sign_in_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
`);

const migrationsDir = join(root, "migrations");
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  console.log("migração aplicada:", file);
}

// No Supabase o `authenticated` recebe os privilégios por padrão; aqui concedemos igual.
await db.exec(`
  grant usage on schema public to authenticated, anon;
  grant select, insert, update, delete on all tables in schema public to authenticated;
  grant usage, select on all sequences in schema public to authenticated;
`);
// (as revogações da migração de profiles precisam valer, então reaplicamos depois do grant geral)
await db.exec(`
  revoke update on public.profiles from authenticated;
  grant update (full_name, avatar_path) on public.profiles to authenticated;
`);

// ---- ajudantes -----------------------------------------------------------------------------
/** executa `fn` como um usuário (role authenticated + sub do JWT); `null` = anônimo */
async function as(userId, fn) {
  await db.exec(userId ? `set role authenticated; select set_config('request.jwt.claim.sub','${userId}',false);` : `set role anon;`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
  }
}
const q = async (sql, params) => (await db.query(sql, params)).rows;
const fails = async (fn, label) => {
  try {
    await fn();
  } catch {
    return;
  }
  assert.fail(`deveria ter falhado: ${label}`);
};

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed++;
  console.log("  ok ·", name);
};

// ---- cenário -------------------------------------------------------------------------------
const [teacher] = await q(`insert into auth.users (email) values ('vanessa@ling.test') returning id`);
await q(`update public.profiles set role = 'teacher' where id = $1`, [teacher.id]); // promoção feita pelo servidor

await q(`insert into public.students (full_name, display_name, email) values
  ('Ana Teste','Ana','ana@ling.test'), ('Beto Teste','Beto','beto@ling.test'), ('Sem Conta','Sem',null)`);
const [ana, beto] = await q(`select * from public.students where email in ('ana@ling.test','beto@ling.test') order by email`);

// contas criadas por convite -> o gatilho vincula pelo e-mail
const [anaUser] = await q(`insert into auth.users (email) values ('ANA@ling.test') returning id`);
const [betoUser] = await q(`insert into auth.users (email) values ('beto@ling.test') returning id`);

await q(`insert into public.sessions (student_id, held_on, title, status) values
  ($1,'2026-11-01','Aula da Ana publicada','published'),
  ($1,'2026-11-02','Rascunho da Ana','draft'),
  ($2,'2026-11-01','Aula do Beto','published')`, [ana.id, beto.id]);
await q(`insert into public.teacher_notes (student_id, body) values ($1,'privado da professora')`, [ana.id]);
await q(`insert into public.assignments (student_id, title, status) values ($1,'Tarefa da Ana','published'), ($2,'Tarefa do Beto','published')`, [ana.id, beto.id]);
await q(`insert into public.materials (student_id, title, kind, url, status) values
  (null,'Biblioteca geral','link','https://x.test','published'),
  ($1,'Só da Ana','link','https://x.test','published'),
  ($2,'Só do Beto','link','https://x.test','published')`, [ana.id, beto.id]);

console.log("\ntestes:");

await test("gatilho cria perfil como aluno e vincula o cadastro pelo e-mail (sem diferenciar maiúsculas)", async () => {
  const [p] = await q(`select role, full_name from public.profiles where id = $1`, [anaUser.id]);
  assert.equal(p.role, "student");
  assert.equal(p.full_name, "Ana Teste");
  const [s] = await q(`select profile_id from public.students where id = $1`, [ana.id]);
  assert.equal(s.profile_id, anaUser.id);
});

await test("anônimo não lê nada", async () => {
  await fails(() => as(null, () => q(`select * from public.students`)), "anon lendo students");
});

await test("aluno vê somente o próprio cadastro", async () => {
  const rows = await as(anaUser.id, () => q(`select display_name from public.students`));
  assert.deepEqual(rows.map((r) => r.display_name), ["Ana"]);
});

await test("aluno vê só as próprias aulas PUBLICADAS (sem rascunho, sem aula de outro aluno)", async () => {
  const rows = await as(anaUser.id, () => q(`select title from public.sessions order by held_on`));
  assert.deepEqual(rows.map((r) => r.title), ["Aula da Ana publicada"]);
});

await test("aluno nunca lê observações privadas da professora", async () => {
  const rows = await as(anaUser.id, () => q(`select * from public.teacher_notes`));
  assert.equal(rows.length, 0);
  await fails(() => as(anaUser.id, () => q(`insert into public.teacher_notes (student_id, body) values ($1,'x')`, [ana.id])), "aluno escrevendo nota");
});

await test("aluno vê biblioteca geral + material pessoal, nunca o de outro aluno", async () => {
  const rows = await as(anaUser.id, () => q(`select title from public.materials order by title`));
  assert.deepEqual(rows.map((r) => r.title), ["Biblioteca geral", "Só da Ana"]);
});

await test("aluno não consegue virar professora nem editar o papel", async () => {
  await fails(() => as(anaUser.id, () => q(`update public.profiles set role = 'teacher' where id = $1`, [anaUser.id])), "update role");
  const [p] = await q(`select role from public.profiles where id = $1`, [anaUser.id]);
  assert.equal(p.role, "student");
  await as(anaUser.id, () => q(`update public.profiles set full_name = 'Ana Silva' where id = $1`, [anaUser.id]));
  const [n] = await q(`select full_name from public.profiles where id = $1`, [anaUser.id]);
  assert.equal(n.full_name, "Ana Silva");
});

await test("aluno não altera o próprio cadastro nem o de outros (status, objetivo...)", async () => {
  const changed = await as(anaUser.id, () => q(`update public.students set status = 'ended' returning id`));
  assert.equal(changed.length, 0);
});

await test("aluno registra produção própria, mas não em nome de outro aluno", async () => {
  await as(anaUser.id, () => q(`insert into public.productions (student_id, kind, content, source, status) values ($1,'writing','meu texto','student','published')`, [ana.id]));
  await fails(() => as(anaUser.id, () => q(`insert into public.productions (student_id, kind, content, source, status) values ($1,'writing','x','student','published')`, [beto.id])), "produção no nome do Beto");
  await fails(() => as(anaUser.id, () => q(`insert into public.productions (student_id, kind, content, source, status) values ($1,'writing','x','teacher','published')`, [ana.id])), "fingir ser a professora");
});

await test("aluno vê só as próprias produções; Beto não vê a da Ana", async () => {
  assert.equal((await as(anaUser.id, () => q(`select * from public.productions`))).length, 1);
  assert.equal((await as(betoUser.id, () => q(`select * from public.productions`))).length, 0);
});

await test("entrega: só na própria tarefa publicada, e sem mexer em nota/correção", async () => {
  const [taskAna] = await q(`select id from public.assignments where student_id = $1`, [ana.id]);
  const [taskBeto] = await q(`select id from public.assignments where student_id = $1`, [beto.id]);
  await as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'resposta')`, [taskAna.id, ana.id]));
  await fails(() => as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'x')`, [taskBeto.id, ana.id])), "entregar na tarefa do Beto");
  await fails(() => as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body, feedback) values ($1,$2,'x','nota 10')`, [taskAna.id, ana.id])), "preencher o retorno da professora");
  await fails(() => as(anaUser.id, () => q(`update public.submissions set assignment_id = $1`, [taskBeto.id])), "mover entrega para outra tarefa");
});

await test("professora vê e gerencia todos os alunos, aulas e notas", async () => {
  assert.equal((await as(teacher.id, () => q(`select * from public.students`))).length, 3);
  assert.equal((await as(teacher.id, () => q(`select * from public.sessions`))).length, 3);
  assert.equal((await as(teacher.id, () => q(`select * from public.teacher_notes`))).length, 1);
  await as(teacher.id, () => q(`update public.students set goal = 'fluência' where id = $1`, [ana.id]));
});

await test("visão geral respeita o RLS: professora vê todos com contagens; aluno só a si", async () => {
  const all = await as(teacher.id, () => q(`select display_name, has_account, sessions, drafts from public.student_overview order by display_name`));
  assert.equal(all.length, 3);
  const ana = all.find((r) => r.display_name === "Ana");
  assert.equal(ana.has_account, true);
  assert.equal(ana.sessions, 2);
  assert.equal(ana.drafts, 1);
  const own = await as(anaUser.id, () => q(`select display_name, sessions from public.student_overview`));
  assert.deepEqual(own.map((r) => [r.display_name, r.sessions]), [["Ana", 1]]); // só a aula publicada
});

const [adminUser] = await q(`insert into auth.users (email) values ('dev@ling.test') returning id`);
await q(`update public.profiles set role = 'admin' where id = $1`, [adminUser.id]); // promoção feita pelo servidor

await test("admin: só o papel admin chama as funções (aluno e professora são barrados)", async () => {
  await fails(() => as(anaUser.id, () => q(`select public.admin_overview()`)), "aluno");
  await fails(() => as(teacher.id, () => q(`select public.admin_students()`)), "professora");
  await fails(() => as(null, () => q(`select public.admin_users()`)), "anônimo");
  const [{ admin_overview: o }] = await as(adminUser.id, () => q(`select public.admin_overview()`));
  assert.equal(o.students.total, 3);
  assert.equal(o.sessions.total, 3);
  assert.equal(o.sessions.draft, 1);
  assert.equal(o.users.admins, 1);
  assert.equal(o.users.teachers, 1);
  assert.equal(o.monthly.length, 12);
});

await test("admin não é aluno nem lê tabelas de alunos; funções não vazam conteúdo", async () => {
  for (const table of ["students", "sessions", "productions", "teacher_notes", "assignments", "consents"]) {
    assert.equal((await as(adminUser.id, () => q(`select * from public.${table}`))).length, 0, `admin lendo ${table}`);
  }
  // a biblioteca geral (sem aluno, publicada) é de todos os logados; material PESSOAL de aluno nunca
  assert.deepEqual((await as(adminUser.id, () => q(`select title from public.materials`))).map((r) => r.title), ["Biblioteca geral"]);
  assert.equal((await q(`select count(*)::int as n from public.students where profile_id = $1`, [adminUser.id]))[0].n, 0, "admin sem vínculo com students");
  const [{ admin_students: list }] = await as(adminUser.id, () => q(`select public.admin_students()`));
  assert.equal(list.length, 3);
  const text = JSON.stringify(list);
  assert.ok(!text.includes("nota privada") && !text.includes("meu texto"), "nenhum conteúdo nas métricas");
  assert.equal(list.find((x) => x.full_name === "Ana Teste").notes, 1); // só a contagem
  const [{ admin_users: users }] = await as(adminUser.id, () => q(`select public.admin_users()`));
  assert.ok(users.some((u) => u.role === "admin" && u.student_id === null));
  const [{ admin_security: sec }] = await as(adminUser.id, () => q(`select public.admin_security()`));
  assert.ok(sec.tables.every((t) => t.rls === true), "toda tabela pública com RLS ligado");
  assert.ok(sec.tables.every((t) => t.open_policies === 0), "nenhuma política aberta a anon/public");
  const [{ admin_audit: audit }] = await as(adminUser.id, () => q(`select public.admin_audit(10)`));
  assert.ok(audit.length > 0 && audit.length <= 10);
  // ninguém vira admin pelo navegador
  await as(betoUser.id, () => q(`update public.profiles set role = 'admin' where id = $1`, [betoUser.id]).catch(() => null));
  assert.equal((await q(`select role from public.profiles where id = $1`, [betoUser.id]))[0].role, "student");
});

await test("percurso: correção fica ligada ao original, que continua intacto", async () => {
  const [orig] = await q(`insert into public.productions (student_id, kind, content, source, status) values ($1,'speaking','I go to party','teacher','published') returning id`, [ana.id]);
  await q(`insert into public.productions (student_id, kind, content, source, status, revision_of, revision_note) values ($1,'speaking','I went to a party','teacher','published',$2,'Correção')`, [ana.id, orig.id]);
  const rows = await as(anaUser.id, () => q(`select content, revision_of from public.productions where id = $1 or revision_of = $1 order by revision_of nulls first`, [orig.id]));
  assert.deepEqual(rows.map((r) => r.content), ["I go to party", "I went to a party"]);
  // aluno não cria "correção" nem liga referência por conta própria
  await fails(() => as(anaUser.id, () => q(`insert into public.productions (student_id, kind, content, source, status, revision_of) values ($1,'writing','x','student','published',$2)`, [ana.id, orig.id])), "aluno criando correção");
});

await test("percurso: referências, fotos e momentos só do próprio aluno e publicados", async () => {
  await q(`insert into public.study_references (student_id, kind, title, status) values ($1,'book','Livro da Ana','published'), ($1,'film','Rascunho','draft'), ($2,'book','Livro do Beto','published')`, [ana.id, beto.id]);
  await q(`insert into public.student_media (student_id, storage_path, status) values ($1,$3,'published'), ($2,$4,'published')`, [ana.id, beto.id, `${ana.id}/a.jpg`, `${beto.id}/b.jpg`]);
  await q(`insert into public.learning_milestones (student_id, occurred_on, title, status) values ($1,'2026-01-01','Marco da Ana','published'), ($1,'2026-01-02','Marco rascunho','draft')`, [ana.id]);
  assert.deepEqual((await as(anaUser.id, () => q(`select title from public.study_references`))).map((r) => r.title), ["Livro da Ana"]);
  assert.deepEqual((await as(anaUser.id, () => q(`select storage_path from public.student_media`))).map((r) => r.storage_path), [`${ana.id}/a.jpg`]);
  assert.deepEqual((await as(anaUser.id, () => q(`select title from public.learning_milestones`))).map((r) => r.title), ["Marco da Ana"]);
  assert.equal((await as(betoUser.id, () => q(`select * from public.learning_milestones`))).length, 0);
  await fails(() => as(anaUser.id, () => q(`insert into public.learning_milestones (student_id, occurred_on, title) values ($1,'2026-01-01','x')`, [ana.id])), "aluno escrevendo marco");
  // o arquivo precisa morar na pasta do dono
  await fails(() => q(`insert into public.student_media (student_id, storage_path) values ($1,$2)`, [ana.id, `${beto.id}/c.jpg`]), "foto da Ana na pasta do Beto");
});

await test("auditoria: professora lê, aluno não", async () => {
  assert.ok((await as(teacher.id, () => q(`select * from public.audit_events`))).length > 0);
  assert.equal((await as(anaUser.id, () => q(`select * from public.audit_events`))).length, 0);
});

// ---- carga real (só existe na máquina de quem rodou `npm run importar:alunos`) ---------------
const realSeed = join(root, "seed", "real", "seed.sql");
if (existsSync(realSeed)) {
  await test("carga real de alunos aplica sem erro e é idempotente (rodar 2x não duplica)", async () => {
    const sql = readFileSync(realSeed, "utf8");
    const count = async () =>
      (
        await q(`select (select count(*) from public.students where legacy_key is not null)::int as students,
          (select count(*) from public.sessions where source = 'import')::int as sessions,
          (select count(*) from public.productions where source = 'import')::int as productions`)
      )[0];
    await db.exec(sql);
    const first = await count();
    await db.exec(sql);
    assert.deepEqual(await count(), first);
    assert.ok(first.students > 0 && first.productions > 0);
    // tudo importado nasce como rascunho: nenhum aluno enxerga antes da professora publicar
    const published = await q(`select count(*)::int as n from public.productions where source = 'import' and status = 'published'`);
    console.log(`     (${first.students} alunos, ${first.sessions} encontros, ${first.productions} produções; publicadas: ${published[0].n})`);
  });
}

console.log(`\n${passed} testes passaram.`);
await db.close();
