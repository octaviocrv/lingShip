/**
 * Converte os arquivos de acompanhamento dos alunos (.docx) em um SQL de carga para o Supabase.
 *
 *   npm run importar:alunos -- "D:\\caminho\\alunosDaLingShip"
 *
 * Saída (em supabase/seed/real/, IGNORADA pelo Git: o repositório é público e são dados reais):
 *   seed.sql    carga idempotente (pode rodar de novo sem duplicar o que foi importado)
 *   relatorio.md  o que foi lido, por aluno, e o que precisa de conferência
 *
 * Opcional: supabase/seed/real/overrides.json para o que os arquivos não dizem, por chave do aluno:
 *   { "ana-silva": { "isMinor": true, "email": "ana@exemplo.com", "fullName": "Ana Silva" } }
 *
 * Tudo que é importado nasce como RASCUNHO (a professora publica depois). Use --publish para
 * já publicar. Cadastros importados não têm e-mail: a conta é criada quando a professora
 * informar o e-mail e convidar o aluno.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { parseDocument, type ParsedProduction } from "./parse";

type Override = { isMinor?: boolean; email?: string; fullName?: string; phone?: string };

const args = process.argv.slice(2);
const publish = args.includes("--publish");
const sourceDir = args.find((a) => !a.startsWith("--"));
if (!sourceDir) {
  console.error('Uso: npm run importar:alunos -- "<pasta com os .docx>" [--publish]');
  process.exit(1);
}

const outDir = resolve("supabase/seed/real");
mkdirSync(outDir, { recursive: true });
const overridesPath = join(outDir, "overrides.json");
const overrides: Record<string, Override> = existsSync(overridesPath)
  ? JSON.parse(readFileSync(overridesPath, "utf8"))
  : {};

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** "Maria Vitória Progress.docx" -> chave "maria-vitoria"; "Fabio Congress.docx" -> "fabio" */
const keyFromFile = (file: string) => {
  const words = basename(file, extname(file)).trim().split(/\s+/);
  return slug(words.slice(0, -1).join(" ") || words[0]);
};
/** última palavra do nome do arquivo ("Progress", "Congress"...) */
const docTitleFromFile = (file: string) => {
  const words = basename(file, extname(file)).trim().split(/\s+/);
  return words.length > 1 ? words[words.length - 1] : "Documento";
};

type StudentOut = {
  key: string;
  name: string;
  notes: { topic: string; body: string }[];
  sessions: { date: string; productions: ParsedProduction[] }[];
  undated: (ParsedProduction & { docTitle?: string })[];
  images: number;
  files: string[];
  warnings: string[];
};

const students = new Map<string, StudentOut>();
const files = readdirSync(sourceDir)
  .filter((f) => extname(f).toLowerCase() === ".docx" && !f.startsWith("~$"))
  .sort((a, b) => a.localeCompare(b, "pt-BR"));

for (const file of files) {
  const doc = parseDocument(join(sourceDir, file));
  const key = keyFromFile(file);
  const entry =
    students.get(key) ??
    ({ key, name: "", notes: [], sessions: [], undated: [], images: 0, files: [], warnings: [] } satisfies StudentOut);

  if (doc.studentName) entry.name = doc.studentName;
  if (!entry.name) entry.name = file.split(" ")[0];
  entry.notes.push(...doc.notes);
  entry.sessions.push(...doc.sessions);
  const title = docTitleFromFile(file);
  // arquivos que não são o "Progress" principal (ex.: material de congresso) ficam identificados
  entry.undated.push(...doc.undated.map((p) => (title === "Progress" ? p : { ...p, label: title })));
  entry.images += doc.imageCount;
  entry.files.push(file);
  entry.warnings.push(...doc.warnings);
  students.set(key, entry);
}

// ---- SQL -----------------------------------------------------------------------------------
const lit = (value: string | null | undefined) => {
  if (value === null || value === undefined || value === "") return "null";
  // dollar-quoting: dispensa escapar aspas e barras
  return `$ls$${value}$ls$`;
};
const status = publish ? "published" : "draft";

const sql: string[] = [
  "-- Gerado por scripts/importar-alunos. NÃO versionar (dados reais). Idempotente.",
  "begin;",
];

for (const s of [...students.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  const o = overrides[s.key] ?? {};
  const fullName = o.fullName ?? s.name;
  const displayName = fullName.split(" ")[0];
  const firstDate = s.sessions.map((x) => x.date).sort()[0];

  sql.push(`
-- ${s.key}
insert into public.students (legacy_key, full_name, display_name, email, phone, is_minor, started_on)
values (${lit(s.key)}, ${lit(fullName)}, ${lit(displayName)}, ${lit(o.email)}, ${lit(o.phone)}, ${o.isMinor ? "true" : "false"}, ${firstDate ? `'${firstDate}'` : "null"})
on conflict (legacy_key) do update set
  full_name = excluded.full_name,
  display_name = excluded.display_name,
  email = coalesce(excluded.email, public.students.email),
  phone = coalesce(excluded.phone, public.students.phone),
  is_minor = excluded.is_minor,
  started_on = excluded.started_on;`);

  // recarga limpa SOMENTE do que veio de importação (nada criado à mão é tocado)
  sql.push(`delete from public.productions where source = 'import' and student_id = (select id from public.students where legacy_key = ${lit(s.key)});`);
  sql.push(`delete from public.sessions where source = 'import' and student_id = (select id from public.students where legacy_key = ${lit(s.key)});`);
  sql.push(`delete from public.teacher_notes where topic like 'importado:%' and student_id = (select id from public.students where legacy_key = ${lit(s.key)});`);

  for (const note of s.notes) {
    sql.push(
      `insert into public.teacher_notes (student_id, topic, body) select id, ${lit(`importado: ${note.topic}`)}, ${lit(note.body)} from public.students where legacy_key = ${lit(s.key)};`,
    );
  }

  const bySessionDate = new Map<string, ParsedProduction[]>();
  for (const session of s.sessions) {
    bySessionDate.set(session.date, [...(bySessionDate.get(session.date) ?? []), ...session.productions]);
  }

  for (const [date, productions] of [...bySessionDate.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    sql.push(
      `insert into public.sessions (student_id, held_on, status, source) select id, '${date}', '${status}', 'import' from public.students where legacy_key = ${lit(s.key)};`,
    );
    for (const p of productions) {
      sql.push(
        `insert into public.productions (student_id, session_id, kind, title, content, occurred_on, status, source)
select st.id, (select se.id from public.sessions se where se.student_id = st.id and se.held_on = '${date}' and se.source = 'import' order by se.created_at desc limit 1),
  '${p.kind}', ${lit(p.label)}, ${lit(p.content)}, '${date}', '${status}', 'import'
from public.students st where st.legacy_key = ${lit(s.key)};`,
      );
    }
  }

  for (const p of s.undated) {
    sql.push(
      `insert into public.productions (student_id, kind, title, content, occurred_on, status, source) select id, '${p.kind}', ${lit(p.label)}, ${lit(p.content)}, null, '${status}', 'import' from public.students where legacy_key = ${lit(s.key)};`,
    );
  }
}
sql.push("\ncommit;\n");
writeFileSync(join(outDir, "seed.sql"), sql.join("\n"), "utf8");

// ---- relatório -----------------------------------------------------------------------------
const rows = [...students.values()].sort((a, b) => a.key.localeCompare(b.key));
const total = (f: (s: StudentOut) => number) => rows.reduce((n, s) => n + f(s), 0);
const productionsOf = (s: StudentOut) => s.sessions.reduce((n, x) => n + x.productions.length, 0) + s.undated.length;

const labels = new Map<string, number>();
for (const s of rows) for (const x of s.sessions) for (const p of x.productions) labels.set(p.label, (labels.get(p.label) ?? 0) + 1);
const rareLabels = [...labels.entries()].filter(([, n]) => n === 1).map(([l]) => l);

const report = [
  "# Relatório da importação (local, não versionar)",
  "",
  `Pasta lida: ${sourceDir}`,
  `Publicação: ${publish ? "PUBLICADO" : "rascunho (a professora publica depois)"}`,
  "",
  `- Alunos: ${rows.length}`,
  `- Encontros (datas): ${total((s) => s.sessions.length)}`,
  `- Produções: ${total(productionsOf)} (sem data: ${total((s) => s.undated.length)})`,
  `- Observações da professora (perfil): ${total((s) => s.notes.length)}`,
  `- Imagens dentro dos documentos (NÃO importadas, precisam do Storage): ${total((s) => s.images)}`,
  "",
  "| chave | nome no arquivo | encontros | produções | notas | imagens | arquivos |",
  "| --- | --- | ---: | ---: | ---: | ---: | --- |",
  ...rows.map(
    (s) => `| ${s.key} | ${s.name} | ${s.sessions.length} | ${productionsOf(s)} | ${s.notes.length} | ${s.images} | ${s.files.join(", ")} |`,
  ),
  "",
  "## Conferir com a professora",
  "- Os arquivos só têm o primeiro nome: o sobrenome e o e-mail de cada aluno precisam ser informados (overrides.json ou pelo painel).",
  "- Menor de idade (`isMinor`) não é detectável nos arquivos: marcar em overrides.json e registrar o consentimento do responsável.",
  `- Rótulos de atividade que aparecem uma única vez (podem ser texto da professora, não tipo de atividade): ${rareLabels.length ? rareLabels.map((l) => `"${l}"`).join(", ") : "nenhum"}`,
  ...rows.filter((s) => s.warnings.length).map((s) => `- ${s.key}: ${s.warnings.join("; ")}`),
  "",
].join("\n");
writeFileSync(join(outDir, "relatorio.md"), report, "utf8");

console.log(report.split("\n").slice(0, 12).join("\n"));
console.log(`\nGerado: ${join(outDir, "seed.sql")}`);
