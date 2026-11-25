import "server-only";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { nextOccurrence, occurrencesBetween, windowFrom, type LessonChange, type LessonSlot, type Occurrence, type RecessRange } from "@/lib/lessons";
import { createClient } from "../supabase/server";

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
  charged: boolean;
};

const SLOT_COLUMNS = "id, student_id, weekday, start_time, duration_min, every_weeks, anchor_date, active";
const CHANGE_COLUMNS = "id, student_id, kind, slot_id, original_date, starts_at, duration_min, note, charged";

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
  charged: r.charged,
});

/** Recessos que ainda não terminaram (as aulas fixas desses dias saem da agenda). */
async function loadRecess(supabase: Awaited<ReturnType<typeof createClient>>): Promise<RecessRange[]> {
  const [today] = windowFrom();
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
    supabase.from("lesson_changes").select(CHANGE_COLUMNS).eq("student_id", studentId),
    loadRecess(supabase),
  ]);
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot);
  const changeList = ((changes.data ?? []) as ChangeRow[]).map(toChange);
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
  /** instante (ms) em que o servidor montou os dados */
  now: number;
};

export async function getMyLessons(studentId: string | null): Promise<StudentLessons> {
  const empty: StudentLessons = { scheduled: false, hasLink: false, joinHref: null, next: null, upcoming: [], now: Date.now() };
  if (backendMode !== "supabase" || !studentId) return empty;
  const supabase = await createClient();
  const [link, slots, changes, recess] = await Promise.all([
    supabase.from("lesson_links").select("slug, meet_url").eq("student_id", studentId).maybeSingle(),
    supabase.from("lesson_slots").select(SLOT_COLUMNS).eq("student_id", studentId),
    supabase.from("lesson_changes").select(CHANGE_COLUMNS).eq("student_id", studentId),
    loadRecess(supabase),
  ]);
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot);
  const changeList = ((changes.data ?? []) as ChangeRow[]).map(toChange);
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
    now,
  };
}

/** Agenda da professora: as aulas de todos os alunos ativos nos próximos `days` dias. */
export type AgendaItem = Occurrence & { studentName: string; joinHref: string | null };

export async function getTeacherAgenda(days = 7): Promise<{ now: number; items: AgendaItem[] }> {
  const now = Date.now();
  if (backendMode !== "supabase") return { now, items: [] };
  const supabase = await createClient();
  const [students, links, slots, changes, recess] = await Promise.all([
    supabase.from("students").select("id, full_name, status").eq("status", "active"),
    supabase.from("lesson_links").select("student_id, slug, meet_url"),
    supabase.from("lesson_slots").select(SLOT_COLUMNS),
    supabase.from("lesson_changes").select(CHANGE_COLUMNS),
    loadRecess(supabase),
  ]);
  const names = new Map((students.data ?? []).map((s) => [s.id as string, s.full_name as string]));
  const linkOf = new Map((links.data ?? []).map((l) => [l.student_id as string, l]));
  const slotList = ((slots.data ?? []) as SlotRow[]).map(toSlot).filter((s) => names.has(s.studentId));
  const changeList = ((changes.data ?? []) as ChangeRow[]).map(toChange).filter((c) => names.has(c.studentId));
  const [from] = windowFrom();
  // `days` dias a partir de hoje, contando hoje
  const to = windowFrom(Date.now(), days - 1)[1];
  const items = occurrencesBetween(slotList, changeList, from, to, recess).map((o) => {
    const link = linkOf.get(o.studentId);
    return { ...o, studentName: names.get(o.studentId) ?? "Aluno", joinHref: link?.slug && link.meet_url ? joinHref(link.slug) : null };
  });
  return { now, items };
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
