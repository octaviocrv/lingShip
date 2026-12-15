import "server-only";
import { backendMode } from "@/config/env";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import { hourLabel, localDate, localTime, nextOccurrence, occurrencesBetween, weekdayNames, weekdayOf, windowFrom, type LessonChange, type LessonSlot, type Occurrence, type RecessRange } from "@/lib/lessons";
import { createClient } from "../supabase/server";
import { signPaths } from "./storage";
import { timed } from "../perf";

/**
 * Aulas particulares. Lê com o RLS do usuário logado: a professora vê todos os alunos; o aluno
 * só as próprias aulas. A agenda é calculada (src/lib/lessons.ts) a partir da regra + exceções.
 */

type SlotRow = {
  id: string;
  student_id: string;
  weekday: number;
  start_time: string;
  duration_min: number;
  every_weeks: number;
  anchor_date: string;
  active: boolean;
};
type ChangeRow = {
  id: string;
  student_id: string;
  kind: LessonChange["kind"];
  slot_id: string | null;
  original_date: string | null;
  starts_at: string | null;
  duration_min: number | null;
  note: string | null;
  /** só existe depois da migração de mensalidades (20261130000000) */
  charged?: boolean;
};

const SLOT_COLUMNS = "id, student_id, weekday, start_time, duration_min, every_weeks, anchor_date, active";
const CHANGE_COLUMNS = "id, student_id, kind, slot_id, original_date, starts_at, duration_min, note, charged";
/** colunas de antes da migração de mensalidades (sem `charged`) */
const LEGACY_CHANGE_COLUMNS = "id, student_id, kind, slot_id, original_date, starts_at, duration_min, note";

/** Erro de coluna/tabela que ainda não existe no banco (migração pendente). */
export const isMissingSchema = (error: { code?: string } | null | undefined) =>
  Boolean(error && ["42703", "42P01", "PGRST204", "PGRST205"].includes(error.code ?? ""));

const toSlot = (r: SlotRow): LessonSlot => ({
  id: r.id,
  studentId: r.student_id,
  weekday: r.weekday,
  startTime: r.start_time.slice(0, 5),
  durationMin: r.duration_min,
  everyWeeks: r.every_weeks,
  anchorDate: r.anchor_date,
  active: r.active,
});
const toChange = (r: ChangeRow): LessonChange => ({
  id: r.id,
  studentId: r.student_id,
  kind: r.kind,
  slotId: r.slot_id,
  originalDate: r.original_date,
  startsAt: r.starts_at,
  durationMin: r.duration_min,
  note: r.note,
  charged: r.charged ?? false,
});

/**
 * Mudanças pontuais (remarcar, cancelar, extra). Enquanto a migração de mensalidades não estiver
 * aplicada, `charged` não existe: lê sem ela (toda aula cancelada conta como "com reposição").
 */
export async function selectLessonChanges(supabase: Awaited<ReturnType<typeof createClient>>, studentId?: string): Promise<LessonChange[]> {
  const run = (columns: string) => {
    const query = supabase.from("lesson_changes").select(columns);
    return studentId ? query.eq("student_id", studentId) : query;
  };
  let result = await run(CHANGE_COLUMNS);
  if (isMissingSchema(result.error)) result = await run(LEGACY_CHANGE_COLUMNS);
  return ((result.data ?? []) as unknown as ChangeRow[]).map(toChange);
}

/** Recessos que ainda não terminaram (as aulas fixas desses dias saem da agenda). */
async function loadRecess(supabase: Awaited<ReturnType<typeof createClient>>): Promise<RecessRange[]> {
  const [today] = windowFrom();
  // tabela da migração de mensalidades: sem ela, simplesmente não há recesso cadastrado
  const { data } = await supabase.from("recess_periods").select("starts_on, ends_on").gte("ends_on", today);
  return (data ?? []).map((r) => ({ startsOn: r.starts_on as string, endsOn: r.ends_on as string }));
}

/** Endereço relativo que leva à aula (nunca expõe o link do Meet). */
export const joinHref = (slug: string) => routes.lesson(slug);

/** Configuração de um aluno (visão da professora). */
export type LessonConfig = {
  slug: string | null;
  meetUrl: string | null;
  slots: LessonSlot[];
  changes: LessonChange[];
  /** aulas dos próximos 60 dias, com as exceções aplicadas */
  upcoming: Occurrence[];
  /** instante (ms) em que o servidor montou os dados: as telas usam este "agora" */
  now: number;
};

export async function getLessonConfig(studentId: string): Promise<LessonConfig> {
  if (backendMode !== "supabase") return { slug: null, meetUrl: null, slots: [], changes: [], upcoming: [], now: Date.now() };
  const supabase = await createClient();
  const [link, slots, changes, recess] = await Promise.all([
    supabase.from("lesson_links").select("slug, meet_url").eq("student_id", studentId).maybeSingle(),
    supabase.from("lesson_slots").select(SLOT_COLUMNS).eq("student_id", studentId).order("weekday").order("start_time"),
    selectLessonChanges(supabase, studentId),
    loadRecess(supabase),
  ]);
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot);
  const changeList = changes;
  const [from, to] = windowFrom();
  return {
    slug: link.data?.slug ?? null,
    meetUrl: link.data?.meet_url ?? null,
    slots: slotList,
    changes: changeList,
    upcoming: occurrencesBetween(slotList, changeList, from, to, recess),
    now: Date.now(),
  };
}

/** Aulas do aluno logado (o RLS só devolve as dele). */
export type StudentLessons = {
  /** há horário ou aula extra cadastrados */
  scheduled: boolean;
  /** a professora cadastrou o link do Meet */
  hasLink: boolean;
  joinHref: string | null;
  next: Occurrence | null;
  /** próximas aulas (inclui canceladas, marcadas como tal) */
  upcoming: Occurrence[];
  /** recessos da professora que ainda não terminaram */
  recess: RecessRange[];
  /** instante (ms) em que o servidor montou os dados */
  now: number;
};

export async function getMyLessons(studentId: string | null): Promise<StudentLessons> {
  const empty: StudentLessons = { scheduled: false, hasLink: false, joinHref: null, next: null, upcoming: [], recess: [], now: Date.now() };
  if (backendMode !== "supabase" || !studentId) return empty;
  const supabase = await createClient();
  const [link, slots, changes, recess] = await Promise.all([
    supabase.from("lesson_links").select("slug, meet_url").eq("student_id", studentId).maybeSingle(),
    supabase.from("lesson_slots").select(SLOT_COLUMNS).eq("student_id", studentId),
    selectLessonChanges(supabase, studentId),
    loadRecess(supabase),
  ]);
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot);
  const changeList = changes;
  const [from, to] = windowFrom();
  const now = Date.now();
  const upcoming = occurrencesBetween(slotList, changeList, from, to, recess);
  const hasLink = Boolean(link.data?.slug && link.data.meet_url);
  return {
    scheduled: slotList.some((s) => s.active) || changeList.some((c) => c.kind === "extra"),
    hasLink,
    joinHref: hasLink && link.data ? joinHref(link.data.slug) : null,
    next: nextOccurrence(upcoming, now) ?? null,
    upcoming: upcoming.slice(0, 12),
    recess,
    now,
  };
}

/** Agenda da professora: as aulas de todos os alunos ativos nos próximos `days` dias. */
export type AgendaItem = Occurrence & { studentName: string; joinHref: string | null; /** URL assinada da foto de perfil do aluno (só com `photos: true`) */ studentPhoto: string | null };

/** `failed`: a leitura não funcionou (a tela mostra o erro no bloco da agenda, em vez de uma agenda vazia que mentiria). */
export async function getTeacherAgenda(days = 7, { photos = false }: { photos?: boolean } = {}): Promise<{ now: number; items: AgendaItem[]; /** aluno ativo -> URL assinada da foto (só com `photos: true`) */ photos: Record<string, string>; failed?: boolean }> {
  const now = Date.now();
  if (backendMode !== "supabase") return { now, items: [], photos: {} };
  const supabase = await createClient();
  let loaded;
  try {
    // o caminho da foto vem junto do aluno (relação com profiles): economiza uma ida ao banco
    loaded = await timed("agenda.consultas", Promise.all([
      supabase.from("students").select("id, full_name, status, profile_id, profiles(avatar_path)").eq("status", "active"),
      supabase.from("lesson_links").select("student_id, slug, meet_url"),
      supabase.from("lesson_slots").select(SLOT_COLUMNS),
      selectLessonChanges(supabase),
      loadRecess(supabase),
    ]));
  } catch {
    return { now, items: [], photos: {}, failed: true };
  }
  const [students, links, slots, changes, recess] = loaded;
  if (students.error || links.error || slots.error) return { now, items: [], photos: {}, failed: true };
  const names = new Map((students.data ?? []).map((s) => [s.id as string, s.full_name as string]));
  const linkOf = new Map((links.data ?? []).map((l) => [l.student_id as string, l]));
  // foto de perfil dos alunos (URL assinada a cada leitura: a foto nova aparece sempre)
  const photoOf = new Map<string, string>();
  if (photos) {
    type Row = { id: string; profiles: { avatar_path: string | null } | { avatar_path: string | null }[] | null };
    const pathOf = new Map<string, string>();
    for (const row of (students.data ?? []) as unknown as Row[]) {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      if (profile?.avatar_path) pathOf.set(row.id, profile.avatar_path);
    }
    const signed = await timed("agenda.fotos", signPaths(supabase, "avatars", [...pathOf.values()]));
    for (const [id, path] of pathOf) {
      const url = signed.get(path);
      if (url) photoOf.set(id, url);
    }
  }
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot).filter((s) => names.has(s.studentId));
  const changeList = changes.filter((c) => names.has(c.studentId));
  const [from] = windowFrom();
  // `days` dias a partir de hoje, contando hoje
  const to = windowFrom(Date.now(), days - 1)[1];
  const items = occurrencesBetween(slotList, changeList, from, to, recess).map((o) => {
    const link = linkOf.get(o.studentId);
    return { ...o, studentName: names.get(o.studentId) ?? "Aluno", joinHref: link?.slug && link.meet_url ? joinHref(link.slug) : null, studentPhoto: photoOf.get(o.studentId) ?? null };
  });
  return { now, items, photos: Object.fromEntries(photoOf) };
}

/**
 * Destino de /aula/<slug>: o link do Meet. Lê com o RLS de quem pediu, então o aluno só
 * encontra o PRÓPRIO endereço e a professora encontra o de qualquer aluno.
 */
export async function resolveLessonLink(slug: string): Promise<{ studentId: string; meetUrl: string | null } | null> {
  if (backendMode !== "supabase") return null;
  const supabase = await createClient();
  const { data } = await supabase.from("lesson_links").select("student_id, meet_url").eq("slug", slug).maybeSingle();
  return data ? { studentId: data.student_id, meetUrl: data.meet_url } : null;
}

/* ----------------------------------------------------------------------------------------- */
/* Conflito de horário                                                                       */
/* ----------------------------------------------------------------------------------------- */

export type LessonConflict = { studentName: string; start: string; message: string };

/** "quinta (11/12), às 10h", "hoje, às 10h" ou "amanhã, às 10h" */
function whenPhrase(startIso: string, now: number) {
  const day = localDate(startIso);
  const today = localDate(now);
  const time = `às ${hourLabel(localTime(startIso))}`;
  if (day === today) return `hoje, ${time}`;
  const tomorrow = localDate(now + 86_400_000);
  if (day === tomorrow) return `amanhã, ${time}`;
  const [, m, d] = day.split("-");
  return `${weekdayNames[weekdayOf(day)].replace("-feira", "").toLowerCase()} (${d}/${m}), ${time}`;
}

/**
 * Procura uma aula de qualquer aluno ativo que se sobreponha a algum dos horários candidatos
 * (cancelada não conta). `ignore` tira da conta a própria aula que está sendo movida ou editada.
 * Devolve só a primeira, já com a mensagem pronta; `null` = horário livre.
 */
export async function findLessonConflict(candidates: { start: number; end: number }[], ignore?: { slotId: string; originalDate?: string }): Promise<LessonConflict | null> {
  if (backendMode !== "supabase" || !candidates.length) return null;
  const supabase = await createClient();
  const [students, slots, changes, recess] = await Promise.all([
    supabase.from("students").select("id, full_name").eq("status", "active"),
    supabase.from("lesson_slots").select(SLOT_COLUMNS),
    selectLessonChanges(supabase),
    loadRecess(supabase),
  ]);
  const names = new Map((students.data ?? []).map((s) => [s.id as string, s.full_name as string]));
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot).filter((s) => names.has(s.studentId));
  const changeList = changes.filter((c) => names.has(c.studentId));
  const sorted = [...candidates].sort((a, b) => a.start - b.start);
  const from = localDate(sorted[0].start);
  const to = localDate(Math.max(...sorted.map((c) => c.end)));
  const others = occurrencesBetween(slotList, changeList, from, to, recess)
    .filter((o) => o.kind !== "cancelled")
    .filter((o) => !(ignore && o.slotId === ignore.slotId && (!ignore.originalDate || o.originalDate === ignore.originalDate)));
  for (const candidate of sorted) {
    const hit = others.find((o) => new Date(o.start).getTime() < candidate.end && new Date(o.end).getTime() > candidate.start);
    if (hit) {
      const studentName = (names.get(hit.studentId) ?? "outro aluno").trim().split(/\s+/)[0];
      return { studentName, start: hit.start, message: messages.lesson.conflict(studentName, whenPhrase(hit.start, Date.now())) };
    }
  }
  return null;
}
