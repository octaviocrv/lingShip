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
await q(`insert into public.assignments (title, audience, status) values ('Tarefa da Ana','selected','published'), ('Tarefa do Beto','selected','published')`);
await q(`insert into public.assignment_recipients (assignment_id, student_id)
  select a.id, case a.title when 'Tarefa da Ana' then $1::uuid else $2::uuid end from public.assignments a where a.title in ('Tarefa da Ana','Tarefa do Beto')`, [ana.id, beto.id]);
await q(`insert into public.materials (title, audience, kind, url, status) values
  ('Biblioteca geral','all','link','https://x.test','published'),
  ('Só da Ana','selected','link','https://x.test','published'),
  ('Só do Beto','selected','link','https://x.test','published')`);
await q(`insert into public.material_recipients (material_id, student_id)
  select m.id, case m.title when 'Só da Ana' then $1::uuid else $2::uuid end from public.materials m where m.title in ('Só da Ana','Só do Beto')`, [ana.id, beto.id]);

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
  const [taskAna] = await q(`select assignment_id as id from public.assignment_recipients where student_id = $1`, [ana.id]);
  const [taskBeto] = await q(`select assignment_id as id from public.assignment_recipients where student_id = $1`, [beto.id]);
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

await test("admin: a equipe (admin e professora) chama as funções; aluno e anônimo são barrados", async () => {
  await fails(() => as(anaUser.id, () => q(`select public.admin_overview()`)), "aluno");
  assert.equal((await as(teacher.id, () => q(`select public.admin_students()`)))[0].admin_students.length, 3, "professora no painel de métricas");
  await fails(() => as(null, () => q(`select public.admin_users()`)), "anônimo");
  const [{ admin_overview: o }] = await as(adminUser.id, () => q(`select public.admin_overview()`));
  assert.equal(o.students.total, 3);
  assert.equal(o.sessions.total, 3);
  assert.equal(o.sessions.draft, 1);
  assert.equal(o.users.admins, 1);
  assert.equal(o.users.teachers, 1);
  assert.equal(o.monthly.length, 12);
});

await test("admin não é aluno, mas entra no painel da professora (lê o mesmo que ela); funções não vazam conteúdo", async () => {
  // equipe nos dois painéis (migração equipe_nos_dois_paineis): admin lê o mesmo que a professora
  for (const table of ["sessions", "productions", "teacher_notes", "assignments", "consents", "materials"]) {
    const asTeacher = (await as(teacher.id, () => q(`select * from public.${table}`))).length;
    assert.equal((await as(adminUser.id, () => q(`select * from public.${table}`))).length, asTeacher, `admin lendo ${table}`);
  }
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

await test("cursos: aluno só vê curso PUBLICADO e LIBERADO para ele (aulas, anexos e progresso incluídos)", async () => {
  const [pub] = await q(`insert into public.courses (title, status) values ('Curso publicado','published') returning id`);
  const [draft] = await q(`insert into public.courses (title, status) values ('Curso rascunho','draft') returning id`);
  const [other] = await q(`insert into public.courses (title, status) values ('Curso de outro','published') returning id`);
  const mk = async (course) => {
    const [m] = await q(`insert into public.course_modules (course_id, title) values ($1,'Módulo') returning id`, [course]);
    const [l] = await q(`insert into public.lessons (course_id, module_id, title) values ($1,$2,'Aula') returning id`, [course, m.id]);
    await q(`insert into public.attachments (course_id, lesson_id, name, storage_path) values ($1,$2,'a.pdf',$3)`, [course, l.id, `${course}/${l.id}/a.pdf`]);
    return l.id;
  };
  const lessonPub = await mk(pub.id);
  const lessonDraft = await mk(draft.id);
  const lessonOther = await mk(other.id);
  await q(`insert into public.course_access (course_id, student_id) values ($1,$3), ($2,$3), ($4,$5)`, [pub.id, draft.id, ana.id, other.id, beto.id]);

  // Ana: só o publicado que foi liberado para ela
  assert.deepEqual((await as(anaUser.id, () => q(`select title from public.courses`))).map((r) => r.title), ["Curso publicado"]);
  assert.equal((await as(anaUser.id, () => q(`select * from public.lessons`))).length, 1);
  assert.equal((await as(anaUser.id, () => q(`select * from public.course_modules`))).length, 1);
  assert.equal((await as(anaUser.id, () => q(`select * from public.attachments`))).length, 1);
  assert.deepEqual((await as(anaUser.id, () => q(`select course_id from public.course_access`))).map((r) => r.course_id).sort(), [pub.id, draft.id].sort());
  // Beto não vê o curso da Ana; a professora vê tudo
  assert.deepEqual((await as(betoUser.id, () => q(`select title from public.courses`))).map((r) => r.title), ["Curso de outro"]);
  assert.equal((await as(teacher.id, () => q(`select * from public.courses`))).length, 3);
  // aluno não cria, edita nem se libera sozinho
  await fails(() => as(anaUser.id, () => q(`insert into public.courses (title) values ('Meu curso')`)), "aluno criando curso");
  await fails(() => as(anaUser.id, () => q(`insert into public.course_access (course_id, student_id) values ($1,$2)`, [other.id, ana.id])), "aluno se liberando");
  assert.equal((await as(anaUser.id, () => q(`update public.courses set title = 'x' where id = $1 returning id`, [pub.id]))).length, 0);
  // progresso: marca o próprio, só em curso liberado e publicado
  await as(anaUser.id, () => q(`insert into public.lesson_progress (student_id, lesson_id, course_id) values ($1,$2,$3)`, [ana.id, lessonPub, pub.id]));
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_progress (student_id, lesson_id, course_id) values ($1,$2,$3)`, [ana.id, lessonOther, other.id])), "progresso em curso não liberado");
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_progress (student_id, lesson_id, course_id) values ($1,$2,$3)`, [ana.id, lessonDraft, draft.id])), "progresso em curso rascunho");
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_progress (student_id, lesson_id, course_id) values ($1,$2,$3)`, [beto.id, lessonPub, pub.id])), "progresso no nome de outro aluno");
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_progress (student_id, lesson_id, course_id) values ($1,$2,$3)`, [ana.id, lessonPub, other.id])), "progresso com curso trocado");
  assert.equal((await as(betoUser.id, () => q(`select * from public.lesson_progress`))).length, 0);
  assert.equal((await as(teacher.id, () => q(`select * from public.lesson_progress`))).length, 1);
  assert.equal((await as(anaUser.id, () => q(`delete from public.lesson_progress where lesson_id = $1 returning lesson_id`, [lessonPub]))).length, 1);
  // despublicar tira o curso do aluno na hora
  await q(`update public.courses set status = 'draft' where id = $1`, [pub.id]);
  assert.equal((await as(anaUser.id, () => q(`select * from public.courses`))).length, 0);
  assert.equal((await as(anaUser.id, () => q(`select * from public.lessons`))).length, 0);
  // o caminho do Storage só vale para curso liberado
  await q(`update public.courses set status = 'published' where id = $1`, [pub.id]);
  assert.equal((await as(anaUser.id, () => q(`select public.has_course_access_path($1) as ok`, [`${pub.id}/x/a.pdf`])))[0].ok, true);
  assert.equal((await as(anaUser.id, () => q(`select public.has_course_access_path($1) as ok`, [`${other.id}/x/a.pdf`])))[0].ok, false);
  assert.equal((await as(anaUser.id, () => q(`select public.has_course_access_path($1) as ok`, [`${ana.id}/foto.jpg`])))[0].ok, false);
  assert.equal((await as(anaUser.id, () => q(`select public.has_course_access_path($1) as ok`, [`curadoria/a.jpg`])))[0].ok, false);
  // excluir o curso leva módulos, aulas, anexos, liberações e progresso junto
  await q(`delete from public.courses where id = $1`, [other.id]);
  assert.equal((await q(`select count(*)::int as n from public.lessons where course_id = $1`, [other.id]))[0].n, 0);
  assert.equal((await q(`select count(*)::int as n from public.attachments where course_id = $1`, [other.id]))[0].n, 0);
});

await test("conteúdos: material e atividade para TODOS (publicados), anexos e entrega só do próprio aluno", async () => {
  const [mat] = await q(`insert into public.materials (title, kind, url, status, created_by) values ('Material para todos','link','https://x.test','published',$1) returning id`, [teacher.id]);
  const [matDraft] = await q(`insert into public.materials (title, kind, url, status) values ('Material rascunho','link','https://x.test','draft') returning id`);
  const [act] = await q(`insert into public.assignments (title, status) values ('Atividade para todos','published') returning id`);
  const [actDraft] = await q(`insert into public.assignments (title, status) values ('Atividade rascunho','draft') returning id`);
  await q(`insert into public.attachments (material_id, name, storage_path) values ($1,'m.pdf',$2), ($3,'rascunho.pdf',$4)`, [mat.id, `${mat.id}/m.pdf`, matDraft.id, `${matDraft.id}/r.pdf`]);
  await q(`insert into public.attachments (assignment_id, name, storage_path) values ($1,'a.pdf',$2), ($3,'rascunho.pdf',$4)`, [act.id, `${act.id}/a.pdf`, actDraft.id, `${actDraft.id}/r.pdf`]);

  for (const user of [anaUser.id, betoUser.id]) {
    const mats = (await as(user, () => q(`select title from public.materials where title like 'Material%' order by title`))).map((r) => r.title);
    assert.deepEqual(mats, ["Material para todos"]);
    const acts = (await as(user, () => q(`select title from public.assignments where title like 'Atividade%'`))).map((r) => r.title);
    assert.deepEqual(acts, ["Atividade para todos"]);
    assert.deepEqual((await as(user, () => q(`select name from public.attachments where material_id is not null or assignment_id is not null order by name`))).map((r) => r.name), ["a.pdf", "m.pdf"]);
  }
  // o caminho no Storage só vale para conteúdo publicado
  assert.equal((await as(anaUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${mat.id}/m.pdf`])))[0].ok, true);
  assert.equal((await as(anaUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${matDraft.id}/r.pdf`])))[0].ok, false);
  assert.equal((await as(anaUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${act.id}/a.pdf`])))[0].ok, true);

  // aluno não cria material nem atividade
  await fails(() => as(anaUser.id, () => q(`insert into public.assignments (title) values ('x')`)), "aluno criando atividade");
  await fails(() => as(anaUser.id, () => q(`insert into public.attachments (material_id, name, storage_path) values ($1,'x','x/x')`, [mat.id])), "aluno anexando");
  // anexo precisa de exatamente um dono
  await fails(() => q(`insert into public.attachments (material_id, assignment_id, name, storage_path) values ($1,$2,'x','dup/x')`, [mat.id, act.id]), "anexo com dois donos");
  await fails(() => q(`insert into public.attachments (name, storage_path) values ('x','sem/dono')`), "anexo sem dono");

  // entrega: só na atividade publicada, no próprio nome, uma por aluno, e o arquivo na pasta dele
  await as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'minha resposta')`, [act.id, ana.id]));
  await fails(() => as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'de novo')`, [act.id, ana.id])), "segunda entrega");
  await fails(() => as(anaUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'x')`, [actDraft.id, ana.id])), "entrega em rascunho");
  await fails(() => as(betoUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'x')`, [act.id, ana.id])), "entrega no nome de outro");
  await fails(() => q(`insert into public.submissions (assignment_id, student_id, storage_path) values ($1,$2,$3)`, [act.id, beto.id, `${ana.id}/${act.id}/a.mp3`]), "arquivo na pasta de outro aluno");
  await as(anaUser.id, () => q(`update public.submissions set body = 'resposta editada' where assignment_id = $1`, [act.id]));
  assert.equal((await as(betoUser.id, () => q(`select * from public.submissions where assignment_id = $1`, [act.id]))).length, 0);
  assert.equal((await as(teacher.id, () => q(`select body from public.submissions where assignment_id = $1`, [act.id])))[0].body, "resposta editada");
  // excluir o material leva os anexos junto
  await q(`delete from public.materials where id = $1`, [mat.id]);
  assert.equal((await q(`select count(*)::int n from public.attachments where material_id = $1`, [mat.id]))[0].n, 0);
});

await test("leitor: progresso e marcadores são privados de cada pessoa e só de arquivos que ela enxerga", async () => {
  const [mat] = await q(`insert into public.materials (title, kind, url, status) values ('Livro do leitor','link','https://x.test','published') returning id`);
  const [draft] = await q(`insert into public.materials (title, kind, url, status) values ('Livro oculto','link','https://x.test','draft') returning id`);
  const [book] = await q(`insert into public.attachments (material_id, name, storage_path) values ($1,'livro.pdf',$2) returning id`, [mat.id, `${mat.id}/livro.pdf`]);
  const [hidden] = await q(`insert into public.attachments (material_id, name, storage_path) values ($1,'oculto.pdf',$2) returning id`, [draft.id, `${draft.id}/oculto.pdf`]);

  await as(anaUser.id, () => q(`insert into public.reading_progress (user_id, attachment_id, last_page, total_pages, bookmarks) values ($1,$2,12,80,'{3,12}')`, [anaUser.id, book.id]));
  await as(anaUser.id, () => q(`update public.reading_progress set last_page = 20 where attachment_id = $1`, [book.id]));
  assert.equal((await as(anaUser.id, () => q(`select last_page from public.reading_progress`)))[0].last_page, 20);
  assert.equal((await as(betoUser.id, () => q(`select * from public.reading_progress`))).length, 0);
  await fails(() => as(betoUser.id, () => q(`insert into public.reading_progress (user_id, attachment_id) values ($1,$2)`, [anaUser.id, book.id])), "progresso no nome de outra pessoa");
  await fails(() => as(anaUser.id, () => q(`insert into public.reading_progress (user_id, attachment_id) values ($1,$2)`, [anaUser.id, hidden.id])), "progresso de arquivo que ela não enxerga");
  await fails(() => as(anaUser.id, () => q(`update public.reading_progress set last_page = 0 where attachment_id = $1`, [book.id])), "página inválida");
});

await test("aulas particulares: aluno só lê as próprias; regras do link, horários e mudanças", async () => {
  await q(`insert into public.lesson_links (student_id, slug, meet_url) values ($1,'ana','https://meet.google.com/abc-defg-hij'), ($2,'beto',null)`, [ana.id, beto.id]);
  const [slotA] = await q(`insert into public.lesson_slots (student_id, weekday, start_time, duration_min) values ($1,3,'18:00',60) returning id`, [ana.id]);
  const [slotB] = await q(`insert into public.lesson_slots (student_id, weekday, start_time, every_weeks) values ($1,2,'09:30',2) returning id`, [beto.id]);
  await q(`insert into public.lesson_slots (student_id, weekday, start_time) values ($1,5,'18:00')`, [ana.id]); // mais de um por semana
  await q(`insert into public.lesson_changes (student_id, kind, slot_id, original_date) values ($1,'cancelled',$2,'2030-01-02')`, [ana.id, slotA.id]);
  await q(`insert into public.lesson_changes (student_id, kind, starts_at, duration_min) values ($1,'extra','2030-01-05T20:00:00Z',45)`, [beto.id]);

  // isolamento entre alunos
  assert.deepEqual((await as(anaUser.id, () => q(`select slug from public.lesson_links`))).map((r) => r.slug), ["ana"]);
  assert.equal((await as(anaUser.id, () => q(`select * from public.lesson_slots`))).length, 2);
  assert.equal((await as(anaUser.id, () => q(`select * from public.lesson_changes`))).length, 1);
  assert.deepEqual((await as(betoUser.id, () => q(`select slug from public.lesson_links`))).map((r) => r.slug), ["beto"]);
  assert.equal((await as(betoUser.id, () => q(`select * from public.lesson_slots`))).length, 1);
  assert.equal((await as(teacher.id, () => q(`select * from public.lesson_links`))).length, 2);
  assert.equal((await as(teacher.id, () => q(`select * from public.lesson_slots`))).length, 3);
  await fails(() => as(null, () => q(`select * from public.lesson_links`)), "anônimo lendo links");
  assert.equal((await as(adminUser.id, () => q(`select * from public.lesson_links`))).length, 2, "admin no painel da professora lê aulas");

  // aluno nunca grava
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_slots (student_id, weekday, start_time) values ($1,1,'10:00')`, [ana.id])), "aluno criando horário");
  await fails(() => as(anaUser.id, () => q(`insert into public.lesson_links (student_id, slug) values ($1,'outro')`, [ana.id])), "aluno criando link");
  assert.equal((await as(anaUser.id, () => q(`update public.lesson_links set meet_url = 'https://meet.google.com/x-y-z' where student_id = $1 returning 1`, [ana.id]))).length, 0, "aluno trocando o link");
  assert.equal((await as(anaUser.id, () => q(`delete from public.lesson_slots returning 1`))).length, 0, "aluno apagando horário");

  // validações do banco
  const [semConta] = await q(`select id from public.students where email is null limit 1`);
  await fails(() => q(`insert into public.lesson_links (student_id, slug) values ($1,'Ana Maiúscula')`, [semConta.id]), "slug inválido");
  await fails(() => q(`update public.lesson_links set meet_url = 'https://evil.example/abc' where student_id = $1`, [ana.id]), "link que não é do Meet");
  await fails(() => q(`update public.lesson_links set slug = 'beto' where student_id = $1`, [ana.id]), "endereço repetido");
  await fails(() => q(`insert into public.lesson_slots (student_id, weekday, start_time) values ($1,7,'10:00')`, [ana.id]), "dia da semana inválido");
  await fails(() => q(`insert into public.lesson_slots (student_id, weekday, start_time, duration_min) values ($1,1,'10:00',5)`, [ana.id]), "duração curta demais");
  await fails(() => q(`insert into public.lesson_changes (student_id, kind, slot_id, original_date) values ($1,'cancelled',$2,'2030-01-02')`, [ana.id, slotA.id]), "duas mudanças na mesma aula");
  await fails(() => q(`insert into public.lesson_changes (student_id, kind, slot_id, original_date) values ($1,'cancelled',$2,'2030-01-09')`, [ana.id, slotB.id]), "horário de outro aluno");
  await fails(() => q(`insert into public.lesson_changes (student_id, kind, starts_at) values ($1,'moved','2030-01-05T20:00:00Z')`, [ana.id]), "remarcar sem informar a aula");
  await fails(() => q(`insert into public.lesson_changes (student_id, kind) values ($1,'extra')`, [ana.id]), "extra sem data");

  // excluir o horário leva as mudanças dele; excluir o aluno leva tudo
  await q(`delete from public.lesson_slots where id = $1`, [slotA.id]);
  assert.equal((await q(`select count(*)::int n from public.lesson_changes where slot_id = $1`, [slotA.id]))[0].n, 0);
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

await test("destinatários: aluno vê só o que é de todos, dele ou do grupo dele; nunca descobre quem mais recebeu", async () => {
  const [grupo] = await q(`insert into public.assignments (title, status, audience) values ('Tarefa do grupo','published','selected') returning id`);
  const [mat] = await q(`insert into public.materials (title, kind, url, status, audience) values ('Material do grupo','link','https://x.test','published','selected') returning id`);
  await as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'selected',array[$2,$3]::uuid[])`, [grupo.id, ana.id, beto.id]));
  await as(teacher.id, () => q(`select public.set_content_audience('material',$1,'selected',array[$2]::uuid[])`, [mat.id, ana.id]));
  const titles = async (user, table, like) => (await as(user, () => q(`select title from public.${table} where title like $1 order by title`, [like]))).map((r) => r.title);
  assert.deepEqual(await titles(anaUser.id, "assignments", "Tarefa do grupo"), ["Tarefa do grupo"]);
  assert.deepEqual(await titles(betoUser.id, "assignments", "Tarefa do grupo"), ["Tarefa do grupo"]);
  assert.deepEqual(await titles(anaUser.id, "materials", "Material do grupo"), ["Material do grupo"]);
  assert.deepEqual(await titles(betoUser.id, "materials", "Material do grupo"), [], "Beto não está no grupo do material");
  // o aluno só enxerga a própria linha de destinatário (não a lista do grupo)
  assert.deepEqual((await as(anaUser.id, () => q(`select student_id from public.assignment_recipients where assignment_id = $1`, [grupo.id]))).map((r) => r.student_id), [ana.id]);
  // destinatário entrega; quem não é destinatário não lê o anexo
  await as(betoUser.id, () => q(`insert into public.submissions (assignment_id, student_id, body) values ($1,$2,'resposta do Beto')`, [grupo.id, beto.id]));
  assert.equal((await as(betoUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${mat.id}/x.pdf`])))[0].ok, false);
  assert.equal((await as(anaUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${mat.id}/x.pdf`])))[0].ok, true);
  // tirar o Beto: some para ele, mas a entrega dele fica guardada e ele não consegue mais editar
  await as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'selected',array[$2]::uuid[])`, [grupo.id, ana.id]));
  assert.deepEqual(await titles(betoUser.id, "assignments", "Tarefa do grupo"), []);
  assert.equal((await q(`select count(*)::int n from public.submissions where assignment_id = $1 and student_id = $2`, [grupo.id, beto.id]))[0].n, 1, "entrega do Beto preservada");
  assert.equal((await as(betoUser.id, () => q(`update public.submissions set body = 'tarde demais' where assignment_id = $1 returning id`, [grupo.id]))).length, 0, "Beto não edita mais");
  // "selected" sem ninguém não vira "todos"
  await as(teacher.id, () => q(`delete from public.assignment_recipients where assignment_id = $1`, [grupo.id]));
  assert.deepEqual(await titles(anaUser.id, "assignments", "Tarefa do grupo"), []);
  // aluno não troca destinatários, e a professora não coloca aluno inexistente
  await fails(() => as(anaUser.id, () => q(`select public.set_content_audience('activity',$1,'all','{}')`, [grupo.id])), "aluno trocando destinatários");
  await fails(() => as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'selected',array[gen_random_uuid()])`, [grupo.id])), "aluno inexistente");
  await fails(() => as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'selected','{}')`, [grupo.id])), "selected sem ninguém");
  // aluno encerrado: não lê conteúdo (nem o de "todos"), não entra em atribuição nova, mas a entrega dele fica
  await as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'all','{}')`, [grupo.id]));
  assert.deepEqual(await titles(betoUser.id, "assignments", "Tarefa do grupo"), ["Tarefa do grupo"], "ativo vê o de todos");
  await q(`update public.students set status = 'ended' where id = $1`, [beto.id]);
  assert.deepEqual(await titles(betoUser.id, "assignments", "Tarefa do grupo"), [], "encerrado não vê o de todos");
  assert.deepEqual(await titles(betoUser.id, "materials", "Material do grupo"), []);
  assert.equal((await as(betoUser.id, () => q(`select public.can_read_content_path($1) ok`, [`${mat.id}/x.pdf`])))[0].ok, false);
  await fails(() => as(teacher.id, () => q(`select public.set_content_audience('activity',$1,'selected',array[$2]::uuid[])`, [grupo.id, beto.id])), "encerrado como destinatário novo");
  assert.equal((await q(`select count(*)::int n from public.submissions where assignment_id = $1 and student_id = $2`, [grupo.id, beto.id]))[0].n, 1, "entrega do encerrado preservada");
  await q(`update public.students set status = 'active' where id = $1`, [beto.id]);
  // limpeza
  await q(`delete from public.assignments where id = $1`, [grupo.id]);
});

await test('gestão pedagógica: excluir encontro preserva e desvincula todos os registros', async () => {
  const [meeting] = await as(teacher.id,()=>q(`insert into public.sessions(student_id,held_on,summary) values ($1,'2026-11-24','Só texto') returning id`,[ana.id]));
  const [p] = await as(teacher.id,()=>q(`insert into public.productions(student_id,session_id,content,source) values ($1,$2,'Original','teacher') returning id`,[ana.id,meeting.id]));
  const [m] = await as(teacher.id,()=>q(`insert into public.student_media(student_id,session_id,storage_path) values ($1,$2,$3) returning id`,[ana.id,meeting.id,`${ana.id}/preservar.jpg`]));
  const [material] = await as(teacher.id,()=>q(`insert into public.materials(audience,title,kind) values ('selected','Material privado','file') returning id`));
  const [activity] = await as(teacher.id,()=>q(`insert into public.assignments(audience,title) values ('selected','Atividade privada') returning id`));
  await as(teacher.id,()=>q(`select public.set_content_audience('material',$1,'selected',array[$2]::uuid[])`,[material.id,ana.id]));
  await as(teacher.id,()=>q(`select public.set_content_audience('activity',$1,'selected',array[$2]::uuid[])`,[activity.id,ana.id]));
  await as(teacher.id,()=>q(`update public.materials set session_id=$2 where id=$1`,[material.id,meeting.id]));
  await as(teacher.id,()=>q(`update public.assignments set session_id=$2 where id=$1`,[activity.id,meeting.id]));
  await fails(()=>as(anaUser.id,()=>q(`select public.delete_student_session($1,$2)`,[ana.id,meeting.id])),'aluno excluindo encontro');
  await as(teacher.id,()=>q(`select public.delete_student_session($1,$2)`,[ana.id,meeting.id]));
  for(const [table,record] of [['productions',p],['student_media',m],['materials',material],['assignments',activity]]) {
    const [saved] = await q(`select session_id,status from public.${table} where id=$1`,[record.id]);
    assert.equal(saved.session_id,null); assert.equal(saved.status,'draft');
  }
});
await test('gestão pedagógica: histórico automático, privado e correções independentes',async()=>{
  const [p] = await as(teacher.id,()=>q(`insert into public.productions(student_id,content,source) values ($1,'Texto original','teacher') returning id`,[ana.id]));
  await as(teacher.id,()=>q(`update public.productions set content='Transcrição ajustada' where id=$1`,[p.id]));
  const history = await as(teacher.id,()=>q(`select content,changed_by from public.production_history where production_id=$1`,[p.id]));
  assert.equal(history[0].content,'Texto original'); assert.equal(history[0].changed_by,teacher.id);
  assert.equal((await as(anaUser.id,()=>q(`select * from public.production_history`))).length,0);
  const [revision] = await as(teacher.id,()=>q(`insert into public.productions(student_id,content,revision_of,source) values ($1,'Correção pedagógica',$2,'teacher') returning id`,[ana.id,p.id]));
  await fails(()=>as(teacher.id,()=>q(`select public.delete_student_production($1,$2)`,[ana.id,p.id])),'original com correção');
  await as(teacher.id,()=>q(`select public.delete_student_production($1,$2)`,[ana.id,revision.id]));
  assert.equal((await q(`select content from public.productions where id=$1`,[p.id]))[0].content,'Transcrição ajustada');
  await as(teacher.id,()=>q(`select public.delete_student_production($1,$2)`,[ana.id,p.id]));
  assert.equal((await q(`select * from public.production_history where production_id=$1`,[p.id])).length,0);
});
await test('gestão pedagógica: vínculos entre alunos são recusados e rascunhos permanecem privados',async()=>{
  const [meeting] = await as(teacher.id,()=>q(`insert into public.sessions(student_id,held_on) values ($1,'2026-11-24') returning id`,[beto.id]));
  await fails(()=>as(teacher.id,()=>q(`insert into public.productions(student_id,session_id,content) values ($1,$2,'Inválido')`,[ana.id,meeting.id])),'vínculo cruzado');
  const [p] = await as(teacher.id,()=>q(`insert into public.productions(student_id,content,source) values ($1,'Texto privado','teacher') returning id`,[ana.id]));
  assert.equal((await as(anaUser.id,()=>q(`select id from public.productions where id=$1`,[p.id]))).length,0);
  await as(teacher.id,()=>q(`update public.productions set status='published' where id=$1`,[p.id]));
  assert.equal((await as(anaUser.id,()=>q(`select id from public.productions where id=$1`,[p.id]))).length,1);
  assert.equal((await as(betoUser.id,()=>q(`select id from public.productions where id=$1`,[p.id]))).length,0);
  await as(teacher.id,()=>q(`update public.productions set status='draft' where id=$1`,[p.id]));
  assert.equal((await as(anaUser.id,()=>q(`select id from public.productions where id=$1`,[p.id]))).length,0);
});
await test("mensalidades: a equipe lê e grava planos e pagamentos; aluno não vê valores", async () => {
  await as(adminUser.id, () => q(`insert into public.student_plans (student_id, period, weekly_lessons, lessons_per_month, monthly_fee, contract_start, contract_end) values ($1,'annual',2,8,400,'2026-01-06','2027-01-06')`, [ana.id]));
  await as(adminUser.id, () => q(`insert into public.payments (student_id, ref_month, amount_due, amount_paid, paid_on) values ($1,'2026-11-01',400,400,'2026-11-05')`, [ana.id]));
  assert.equal((await as(adminUser.id, () => q(`select * from public.student_plans`))).length, 1);
  assert.ok((await as(adminUser.id, () => q(`select full_name from public.students`))).length >= 2, "admin lê nomes");
  assert.equal((await as(teacher.id, () => q(`select * from public.student_plans`))).length, 1, "professora no painel técnico lê planos");
  for (const who of [anaUser.id, betoUser.id]) {
    assert.equal((await as(who, () => q(`select * from public.student_plans`))).length, 0, "plano invisível");
    assert.equal((await as(who, () => q(`select * from public.payments`))).length, 0, "pagamento invisível");
  }
  await fails(() => as(anaUser.id, () => q(`insert into public.student_plans (student_id, monthly_fee) values ($1, 1)`, [ana.id])), "aluno gravando plano");
  // forma: mês sempre no dia 1; pago exige valor e data juntos
  await fails(() => as(adminUser.id, () => q(`insert into public.payments (student_id, ref_month, amount_due) values ($1,'2026-12-05',400)`, [ana.id])), "mês fora do dia 1");
  await fails(() => as(adminUser.id, () => q(`insert into public.payments (student_id, ref_month, amount_due, paid_on) values ($1,'2026-12-01',400,'2026-12-05')`, [ana.id])), "data sem valor pago");
  // admin lê a agenda (e, no painel da professora, também grava, como ela)
  assert.ok((await as(adminUser.id, () => q(`select * from public.lesson_slots`))).length > 0, "admin lê horários");
});

await test("mensalidades: recesso é gerido pela equipe e lido por todos os logados", async () => {
  await as(adminUser.id, () => q(`insert into public.recess_periods (starts_on, ends_on, label) values ('2026-12-16','2027-01-01','Fim de ano')`));
  assert.equal((await as(anaUser.id, () => q(`select * from public.recess_periods`))).length, 1);
  assert.equal((await as(teacher.id, () => q(`select * from public.recess_periods`))).length, 1);
  await fails(() => as(adminUser.id, () => q(`insert into public.recess_periods (starts_on, ends_on) values ('2027-07-15','2027-07-01')`)), "período invertido");
  await fails(() => as(null, () => q(`select * from public.recess_periods`)), "anônimo");
});

await test("mensalidades: admin_finance para a equipe, com agregados e faixas de preço", async () => {
  await as(teacher.id, () => q(`select public.admin_finance()`)); // professora no painel técnico
  await fails(() => as(anaUser.id, () => q(`select public.admin_finance()`)), "aluno");
  await as(adminUser.id, () => q(`insert into public.student_plans (student_id, weekly_lessons, lessons_per_month, monthly_fee) values ($1,1,4,200)`, [beto.id]));
  const [{ admin_finance: f }] = await as(adminUser.id, () => q(`select public.admin_finance()`));
  assert.equal(Number(f.plans.monthly_expected), 600);
  assert.equal(Number(f.plans.avg_lesson_price), 50);
  assert.equal(f.price_bands.length, 2);
  assert.ok(!JSON.stringify(f).includes("Ana Teste"), "sem nomes no agregado");
});

await test("aula cobrada (aviso com menos de 24h) só pode ser do tipo cancelada", async () => {
  const [slot] = await as(teacher.id, () => q(`select id, student_id from public.lesson_slots limit 1`));
  await fails(() => as(teacher.id, () => q(`insert into public.lesson_changes (student_id, kind, starts_at, charged) values ($1,'extra',now() + interval '2 days', true)`, [slot.student_id])), "extra cobrada");
  await as(teacher.id, () => q(`insert into public.lesson_changes (student_id, kind, slot_id, original_date, charged) values ($1,'cancelled',$2,'2030-01-07',true)`, [slot.student_id, slot.id]));
});
await test("revisão espaçada: aluno lê só os próprios cartões ativos e não escreve neles", async () => {
  await as(teacher.id, () => q(`insert into public.flashcards (student_id, front, back, category) values
    ($1,'to look forward to','esperar ansiosamente','expression'),
    ($1,'cartão pausado','verso','vocabulary'),
    ($2,'cartão do Beto','verso','vocabulary')`, [ana.id, beto.id]));
  await as(teacher.id, () => q(`update public.flashcards set status = 'paused' where front = 'cartão pausado'`));
  const rows = await as(anaUser.id, () => q(`select front from public.flashcards order by front`));
  assert.deepEqual(rows.map((r) => r.front), ["to look forward to"]);
  const changed = await as(anaUser.id, () => q(`update public.flashcards set step = 5 returning id`));
  assert.equal(changed.length, 0, "aluno não altera o cartão direto");
  await fails(() => as(anaUser.id, () => q(`insert into public.flashcards (student_id, front, back) values ($1,'x','y')`, [ana.id])), "aluno criando cartão");
  await fails(() => as(anaUser.id, () => q(`insert into public.review_attempts (flashcard_id, student_id, result, step_before, step_after) select id, student_id, 'good', 0, 1 from public.flashcards limit 1`)), "aluno gravando tentativa");
  assert.equal((await as(adminUser.id, () => q(`select * from public.flashcards`))).length, (await as(teacher.id, () => q(`select * from public.flashcards`))).length, "admin lê os cartões como a professora");
  await fails(() => as(null, () => q(`select * from public.flashcards`)), "anônimo");
});

await test("revisão espaçada: a resposta do aluno muda a próxima data e registra a tentativa", async () => {
  const [card] = await as(anaUser.id, () => q(`select id from public.flashcards where front = 'to look forward to'`));
  const [good] = await as(anaUser.id, () => q(`select * from public.review_flashcard($1, 'good')`, [card.id]));
  assert.equal(good.new_step, 1);
  const [{ diff }] = await q(`select (due_on - (now() at time zone 'America/Sao_Paulo')::date) as diff from public.flashcards where id = $1`, [card.id]);
  assert.equal(diff, 1);
  const [again] = await as(anaUser.id, () => q(`select * from public.review_flashcard($1, 'again')`, [card.id]));
  assert.equal(again.new_step, 0);
  const attempts = await as(anaUser.id, () => q(`select result from public.review_attempts order by id`));
  assert.deepEqual(attempts.map((a) => a.result), ["good", "again"]);
  assert.equal((await as(betoUser.id, () => q(`select * from public.review_attempts`))).length, 0, "Beto não vê tentativas da Ana");
  assert.equal((await as(teacher.id, () => q(`select * from public.review_attempts`))).length, 2, "professora vê o histórico");
});

await test("revisão espaçada: ninguém revisa cartão alheio ou pausado", async () => {
  const [beto1] = await q(`select id from public.flashcards where front = 'cartão do Beto'`);
  const [paused] = await q(`select id from public.flashcards where front = 'cartão pausado'`);
  await fails(() => as(anaUser.id, () => q(`select * from public.review_flashcard($1, 'good')`, [beto1.id])), "cartão de outro aluno");
  await fails(() => as(anaUser.id, () => q(`select * from public.review_flashcard($1, 'good')`, [paused.id])), "cartão pausado");
  await fails(() => as(teacher.id, () => q(`select * from public.review_flashcard($1, 'good')`, [beto1.id])), "professora não responde pelo aluno");
  const [session] = await q(`select id from public.sessions where student_id = $1 limit 1`, [beto.id]);
  await fails(() => as(teacher.id, () => q(`insert into public.flashcards (student_id, session_id, front, back) values ($1,$2,'x','y')`, [ana.id, session.id])), "encontro de outro aluno");
});
await test("revisão espaçada: admin_review_usage para a equipe, com agregados e sem texto dos cartões", async () => {
  await as(teacher.id, () => q(`select public.admin_review_usage()`)); // professora no painel técnico
  await fails(() => as(anaUser.id, () => q(`select public.admin_review_usage()`)), "aluno");
  const [{ admin_review_usage: u }] = await as(adminUser.id, () => q(`select public.admin_review_usage()`));
  assert.ok(Number(u.cards) >= 3);
  assert.equal(Number(u.attempts_30d), 2);
  assert.ok(!JSON.stringify(u).includes("look forward"), "sem texto de cartão");
});

console.log(`\n${passed} testes passaram.`);
await db.close();
