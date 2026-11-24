/**
 * Aplica a CURADORIA de um aluno: o arquivo de acompanhamento lido com atenção, reorganizado
 * em encontros, produções (com a correção ligada ao original), temas, leituras/vídeos, fotos do
 * caderno e momentos marcantes.
 *
 *   npm run curadoria:aplicar -- supabase/seed/real/curadoria/<aluno>.json
 *
 * O JSON fica em supabase/seed/real/ (IGNORADO pelo Git: dados reais). Formato em `Curadoria` abaixo.
 * O que o script faz:
 *   1. sobe as fotos para o bucket privado `student-media` em "<student_id>/caderno/<arquivo>";
 *   2. gera `<aluno>.sql` ao lado do JSON: substitui SOMENTE o que veio de importação daquele
 *      aluno (source = 'import'); nada criado à mão pela professora ou pelo aluno é tocado.
 * Aplicar o SQL: SQL Editor do Supabase ou `psql "$DATABASE_URL" -f <aluno>.sql`.
 *
 * Regra de ouro: o texto das produções entra exatamente como está no arquivo original.
 * Correção é outra produção, com `revisionOf` apontando para o original.
 * Depois de rodar `importar:alunos` de novo, rode a curadoria outra vez (a importação crua
 * substitui os registros importados).
 */
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

type Kind = "speaking" | "writing" | "retelling" | "listening" | "storytelling" | "argument" | "other";
type RefKind = "book" | "film" | "video" | "talk" | "program" | "song" | "article" | "other";

type CProduction = {
  key: string;
  kind: Kind;
  label?: string | null;
  content: string;
  tags?: string[];
  reference?: string;
  revisionOf?: string;
  revisionNote?: string;
};
type CMedia = { file: string; caption?: string; production?: string; reference?: string; width?: number; height?: number };
type CSession = { date: string; title?: string; productions?: CProduction[]; media?: CMedia[] };
type Curadoria = {
  studentKey: string;
  publish: boolean;
  /** pasta das fotos, relativa ao JSON */
  mediaDir?: string;
  references?: { key: string; kind: RefKind; title: string; creator?: string; note?: string }[];
  sessions: CSession[];
  milestones?: { date: string; title: string; body?: string; quote?: string; production?: string; media?: string }[];
};

const file = process.argv[2];
if (!file) {
  console.error("Uso: npm run curadoria:aplicar -- <curadoria.json>");
  process.exit(1);
}
const jsonPath = resolve(file);
const data = JSON.parse(readFileSync(jsonPath, "utf8")) as Curadoria;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY (.env.local).");
const admin = createClient(url, secret, { auth: { persistSession: false } });

const { data: student, error } = await admin.from("students").select("id").eq("legacy_key", data.studentKey).maybeSingle();
if (error || !student) throw new Error(`Aluno "${data.studentKey}" não encontrado: ${error?.message ?? "sem cadastro"}`);
const studentId: string = student.id;

// ---- validação: toda referência cruzada precisa existir -------------------------------------
const ids = new Map<string, string>(); // chave da curadoria -> uuid
const need = (key: string | undefined, what: string) => {
  if (key && !ids.has(key)) throw new Error(`${what} "${key}" não existe na curadoria`);
  return key ? `'${ids.get(key)}'` : "null";
};
for (const r of data.references ?? []) ids.set(`ref:${r.key}`, randomUUID());
for (const s of data.sessions) {
  ids.set(`session:${s.date}`, randomUUID());
  for (const p of s.productions ?? []) {
    if (ids.has(p.key)) throw new Error(`chave de produção repetida: ${p.key}`);
    ids.set(p.key, randomUUID());
  }
  for (const m of s.media ?? []) ids.set(`media:${m.file}`, randomUUID());
}

// ---- 1. fotos -------------------------------------------------------------------------------
const mediaDir = join(dirname(jsonPath), data.mediaDir ?? `${data.studentKey}-media`);
const pathOf = (fileName: string) => `${studentId}/caderno/${basename(fileName)}`;
for (const s of data.sessions) {
  for (const m of s.media ?? []) {
    const body = readFileSync(join(mediaDir, m.file));
    const { error: upErr } = await admin.storage
      .from("student-media")
      .upload(pathOf(m.file), body, { contentType: m.file.endsWith(".png") ? "image/png" : "image/jpeg", upsert: true });
    if (upErr) throw new Error(`Falha ao subir ${m.file}: ${upErr.message}`);
    console.log("foto:", pathOf(m.file));
  }
}

// ---- 2. SQL ---------------------------------------------------------------------------------
const lit = (v: string | null | undefined) => (v === null || v === undefined || v === "" ? "null" : `$cur$${v}$cur$`);
const arr = (tags: string[] | undefined) => (tags?.length ? `array[${tags.map(lit).join(",")}]::text[]` : "'{}'::text[]");
const status = data.publish ? "published" : "draft";
const sid = `'${studentId}'`;
const wipe = (table: string, extra = "") => `delete from public.${table} where source = 'import' and student_id = ${sid}${extra};`;

const sql: string[] = [
  `-- Curadoria de "${data.studentKey}". Gerado por scripts/curadoria/aplicar.mts. NÃO versionar (dados reais).`,
  "begin;",
  wipe("learning_milestones"),
  wipe("student_media"),
  wipe("productions", " and revision_of is not null"),
  wipe("productions"),
  wipe("sessions"),
  wipe("study_references"),
];

for (const r of data.references ?? []) {
  sql.push(
    `insert into public.study_references (id, student_id, kind, title, creator, note, status, source) values ('${ids.get(`ref:${r.key}`)}', ${sid}, '${r.kind}', ${lit(r.title)}, ${lit(r.creator)}, ${lit(r.note)}, '${status}', 'import');`,
  );
}

for (const s of data.sessions) {
  const sessionId = ids.get(`session:${s.date}`);
  sql.push(
    `insert into public.sessions (id, student_id, held_on, title, status, source) values ('${sessionId}', ${sid}, '${s.date}', ${lit(s.title)}, '${status}', 'import');`,
  );
  // originais antes das correções (a correção aponta para uma linha que já precisa existir)
  const ordered = (s.productions ?? [])
    .map((p, i) => ({ p, i }))
    .sort((a, b) => Number(!!a.p.revisionOf) - Number(!!b.p.revisionOf));
  for (const { p, i } of ordered) {
    sql.push(
      `insert into public.productions (id, student_id, session_id, kind, title, content, occurred_on, status, source, revision_of, revision_note, tags, reference_id, position) values ('${ids.get(p.key)}', ${sid}, '${sessionId}', '${p.kind}', ${lit(p.label)}, ${lit(p.content)}, '${s.date}', '${status}', 'import', ${need(p.revisionOf, "produção")}, ${lit(p.revisionNote)}, ${arr(p.tags)}, ${need(p.reference && `ref:${p.reference}`, "referência")}, ${i});`,
    );
  }
  (s.media ?? []).forEach((m, i) => {
    sql.push(
      `insert into public.student_media (id, student_id, session_id, production_id, reference_id, storage_path, caption, width, height, position, status, source) values ('${ids.get(`media:${m.file}`)}', ${sid}, '${sessionId}', ${need(m.production, "produção")}, ${need(m.reference && `ref:${m.reference}`, "referência")}, ${lit(pathOf(m.file))}, ${lit(m.caption)}, ${m.width ?? "null"}, ${m.height ?? "null"}, ${i}, '${status}', 'import');`,
    );
  });
}

for (const m of data.milestones ?? []) {
  sql.push(
    `insert into public.learning_milestones (student_id, occurred_on, title, body, quote, production_id, media_id, status, source) values (${sid}, '${m.date}', ${lit(m.title)}, ${lit(m.body)}, ${lit(m.quote)}, ${need(m.production, "produção")}, ${need(m.media && `media:${m.media}`, "foto")}, '${status}', 'import');`,
  );
}
sql.push("commit;\n");

const out = jsonPath.replace(/\.json$/, ".sql");
writeFileSync(out, sql.join("\n"), "utf8");
const count = (f: (s: CSession) => number) => data.sessions.reduce((n, s) => n + f(s), 0);
console.log(
  `\n${data.sessions.length} encontros, ${count((s) => s.productions?.length ?? 0)} produções, ${count((s) => s.media?.length ?? 0)} fotos, ${data.references?.length ?? 0} referências, ${data.milestones?.length ?? 0} momentos (${status}).`,
);
console.log(`SQL gerado: ${out}`);
