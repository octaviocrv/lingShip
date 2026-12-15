"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contractPolicy } from "@/config/contract-policy";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { addDays, localDate, normalizeMeet, occurrencesBetween, weekdayOf, zonedInstant, type LessonSlot } from "@/lib/lessons";
import { requireRole } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { findLessonConflict, isMissingSchema } from "@/server/repositories/lessons";

/**
 * Ações das aulas particulares. Só a professora grava (requireRole + RLS no banco). O aluno
 * apenas lê as próprias aulas. Horários sempre em America/Sao_Paulo.
 */

type Result = NonNullable<ActionState>;
type Fail = Extract<Result, { ok: false }>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Fail => ({ ok: false, message });
/** choque de horário: a tela abre o diálogo de conflito em vez de um aviso comum */
const conflict = (message: string): Fail => ({ ok: false, message, code: "conflict" });
const DEMO = fail("Modo demonstração: nada é salvo.");
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");

const id = z.uuid();

async function teacher() {
  const session = await requireRole("teacher");
  if (session.demo) return null;
  return { session, supabase: await createClient() };
}

function refresh(studentId: string) {
  revalidatePath(routes.platform.teacher.student(studentId));
  revalidatePath(routes.platform.teacher.students);
  revalidatePath(routes.platform.teacher.home);
  revalidatePath(routes.platform.student.home);
  revalidatePath(routes.platform.student.classes);
}

/* ----------------------------------------------------------------------------------------- */
/* Link do Meet e endereço /aula/<slug>                                                      */
/* ----------------------------------------------------------------------------------------- */

/** Primeiro nome sem acento, para o endereço curto. */
function slugBase(name: string) {
  const base = name
    .trim()
    .split(/\s+/)[0]
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return base || "aluno";
}

/** Cadastra, troca ou apaga o link do Meet. O endereço /aula/<slug> nasce na primeira vez e nunca muda. */
export async function saveLessonLinkAction(studentId: string, meetUrl: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(studentId).success) return INVALID;

  const url = normalizeMeet(meetUrl);
  if (url === "invalid") return fail("Esse link não parece ser do Google Meet. Ele começa com meet.google.com/…");

  const { supabase } = ctx;
  const { data: existing } = await supabase.from("lesson_links").select("slug").eq("student_id", studentId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("lesson_links").update({ meet_url: url }).eq("student_id", studentId);
    if (error) return fail(messages.error.saveFailed);
  } else {
    const { data: student } = await supabase.from("students").select("display_name, full_name").eq("id", studentId).maybeSingle();
    if (!student) return INVALID;
    const base = slugBase(student.display_name || student.full_name);
    for (let attempt = 1; attempt <= 30; attempt++) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      const { error } = await supabase.from("lesson_links").insert({ student_id: studentId, slug, meet_url: url });
      if (!error) break;
      if (error.code !== "23505") return fail(messages.error.saveFailed);
      if (attempt === 30) return fail(messages.error.saveFailed);
    }
  }
  refresh(studentId);
  return ok(url ? "Link da aula salvo." : "Link removido.");
}

/* ----------------------------------------------------------------------------------------- */
/* Horários fixos                                                                            */
/* ----------------------------------------------------------------------------------------- */

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe um horário válido.");
const slotSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  startTime: timeSchema,
  durationMin: z.number().int().min(15, "A aula precisa ter ao menos 15 minutos.").max(240, "Use até 4 horas."),
  everyWeeks: z.number().int().min(1).max(8),
});

/** Próxima data (a partir de hoje, inclusive) que cai no dia da semana pedido. */
function nextDateOnWeekday(weekday: number) {
  const today = localDate(Date.now());
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}

export async function saveSlotAction(
  studentId: string,
  slotId: string | null,
  input: { weekday: number; startTime: string; durationMin: number; everyWeeks: number },
): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(studentId).success || (slotId !== null && !id.safeParse(slotId).success)) return INVALID;
  const parsed = slotSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { weekday, startTime, durationMin, everyWeeks } = parsed.data;
  const { supabase } = ctx;

  // choque de horário: as próximas 8 semanas desse horário não podem bater com outra aula
  const { data: existingSlot } = slotId
    ? await supabase.from("lesson_slots").select("weekday, every_weeks, anchor_date").eq("id", slotId).eq("student_id", studentId).maybeSingle()
    : { data: null };
  const keepsAnchor = existingSlot && existingSlot.weekday === weekday && existingSlot.every_weeks === everyWeeks;
  const candidate: LessonSlot = { id: slotId ?? "novo", studentId, weekday, startTime, durationMin, everyWeeks, anchorDate: keepsAnchor ? existingSlot.anchor_date : nextDateOnWeekday(weekday), active: true };
  const today = localDate(Date.now());
  const candidates = occurrencesBetween([candidate], [], today, addDays(today, 55))
    .map((o) => ({ start: new Date(o.start).getTime(), end: new Date(o.end).getTime() }))
    .filter((c) => c.start > Date.now());
  const clash = await findLessonConflict(candidates, slotId ? { slotId } : undefined);
  if (clash) return conflict(clash.message);

  if (slotId === null) {
    const { error } = await supabase.from("lesson_slots").insert({
      student_id: studentId,
      weekday,
      start_time: startTime,
      duration_min: durationMin,
      every_weeks: everyWeeks,
      anchor_date: nextDateOnWeekday(weekday),
    });
    if (error) return fail(messages.error.saveFailed);
  } else {
    const { data: current } = await supabase.from("lesson_slots").select("weekday, every_weeks").eq("id", slotId).eq("student_id", studentId).maybeSingle();
    if (!current) return INVALID;
    // mudou o dia ou a frequência: a contagem das semanas recomeça na próxima aula
    const reanchor = current.weekday !== weekday || current.every_weeks !== everyWeeks;
    const { error } = await supabase
      .from("lesson_slots")
      .update({
        weekday,
        start_time: startTime,
        duration_min: durationMin,
        every_weeks: everyWeeks,
        ...(reanchor ? { anchor_date: nextDateOnWeekday(weekday) } : {}),
      })
      .eq("id", slotId)
      .eq("student_id", studentId);
    if (error) return fail(messages.error.saveFailed);
  }
  refresh(studentId);
  return ok("Horário salvo.");
}

export async function deleteSlotAction(studentId: string, slotId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(studentId).success || !id.safeParse(slotId).success) return INVALID;
  const { error } = await ctx.supabase.from("lesson_slots").delete().eq("id", slotId).eq("student_id", studentId);
  if (error) return fail(messages.error.saveFailed);
  refresh(studentId);
  return ok("Horário removido.");
}

/* ----------------------------------------------------------------------------------------- */
/* Mudanças pontuais: cancelar, remarcar e aula extra                                        */
/* ----------------------------------------------------------------------------------------- */

const dateSchema = z.iso.date("Informe uma data válida.");
const noteSchema = z
  .string()
  .trim()
  .max(300, "Use até 300 caracteres na observação.")
  .optional()
  .transform((v) => v || null);

const changeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("cancelled"), slotId: z.uuid(), originalDate: dateSchema, note: noteSchema }),
  z.object({ kind: z.literal("moved"), slotId: z.uuid(), originalDate: dateSchema, date: dateSchema, time: timeSchema, durationMin: z.number().int().min(15).max(240).optional(), note: noteSchema }),
  z.object({ kind: z.literal("extra"), date: dateSchema, time: timeSchema, durationMin: z.number().int().min(15, "A aula precisa ter ao menos 15 minutos.").max(240, "Use até 4 horas."), note: noteSchema }),
]);

export type LessonChangeInput =
  | { kind: "cancelled"; slotId: string; originalDate: string; note?: string }
  | { kind: "moved"; slotId: string; originalDate: string; date: string; time: string; durationMin?: number; note?: string }
  | { kind: "extra"; date: string; time: string; durationMin: number; note?: string };

export async function addChangeAction(studentId: string, input: LessonChangeInput): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(studentId).success) return INVALID;
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const change = parsed.data;
  const { supabase } = ctx;
  let outsideMonth = false;
  let charged = false;

  if (change.kind !== "cancelled") {
    const start = zonedInstant(change.date, change.time);
    if (start <= Date.now()) return fail("Escolha uma data e um horário que ainda não passaram.");
  }

  if (change.kind === "extra") {
    const extraStart = zonedInstant(change.date, change.time);
    const clash = await findLessonConflict([{ start: extraStart, end: extraStart + change.durationMin * 60_000 }]);
    if (clash) return conflict(clash.message);
    const { error } = await supabase.from("lesson_changes").insert({
      student_id: studentId,
      kind: "extra",
      starts_at: new Date(zonedInstant(change.date, change.time)).toISOString(),
      duration_min: change.durationMin,
      note: change.note,
    });
    if (error) return fail(messages.error.saveFailed);
  } else {
    // a aula citada precisa existir de fato no horário fixo do aluno
    const { data: slot } = await supabase
      .from("lesson_slots")
      .select("id, student_id, weekday, start_time, duration_min, every_weeks, anchor_date, active")
      .eq("id", change.slotId)
      .eq("student_id", studentId)
      .maybeSingle();
    if (!slot) return INVALID;
    const asSlot: LessonSlot = {
      id: slot.id,
      studentId: slot.student_id,
      weekday: slot.weekday,
      startTime: String(slot.start_time).slice(0, 5),
      durationMin: slot.duration_min,
      everyWeeks: slot.every_weeks,
      anchorDate: slot.anchor_date,
      active: slot.active,
    };
    if (!occurrencesBetween([asSlot], [], change.originalDate, change.originalDate).length) return fail("Essa aula não existe no horário do aluno.");

    // remarcar: o novo horário não pode bater com outra aula (a própria aula, na data antiga, não conta)
    if (change.kind === "moved") {
      const movedStart = zonedInstant(change.date, change.time);
      const clash = await findLessonConflict([{ start: movedStart, end: movedStart + (change.durationMin ?? asSlot.durationMin) * 60_000 }], { slotId: change.slotId, originalDate: change.originalDate });
      if (clash) return conflict(clash.message);
    }

    // contrato, 6.4: cancelada com menos de 24h (ou depois do horário) = aula cobrada, sem reposição
    const originalStart = zonedInstant(change.originalDate, asSlot.startTime);
    charged = change.kind === "cancelled" && originalStart - Date.now() < contractPolicy.cancelNoticeHours * 3_600_000;
    // contrato, 6.2: a reposição é dentro do mesmo mês (só avisa, a professora decide)
    outsideMonth = change.kind === "moved" && change.date.slice(0, 7) !== change.originalDate.slice(0, 7);

    // uma mudança por aula: a nova substitui a anterior (que só sai depois de a nova estar gravada)
    const { data: previous } = await supabase.from("lesson_changes").select("id").eq("slot_id", change.slotId).eq("original_date", change.originalDate);
    const row = {
      student_id: studentId,
      kind: change.kind,
      slot_id: change.slotId,
      original_date: change.originalDate,
      starts_at: change.kind === "moved" ? new Date(zonedInstant(change.date, change.time)).toISOString() : null,
      duration_min: change.kind === "moved" ? (change.durationMin ?? null) : null,
      note: change.note,
    };
    let { data: inserted, error } = await supabase.from("lesson_changes").insert({ ...row, charged }).select("id").single();
    // sem a migração de mensalidades a coluna `charged` não existe: grava sem ela
    if (isMissingSchema(error)) {
      ({ data: inserted, error } = await supabase.from("lesson_changes").insert(row).select("id").single());
    }
    if (error || !inserted) return fail(messages.error.saveFailed);
    const stale = (previous ?? []).map((p) => p.id as string).filter((x) => x !== inserted.id);
    if (stale.length) await supabase.from("lesson_changes").delete().in("id", stale);
  }
  refresh(studentId);
  if (change.kind === "cancelled") {
    return ok(charged ? "Aula cancelada com menos de 24h de antecedência. Sem reposição." : "Aula cancelada. O aluno tem direito a reposição.");
  }
  if (change.kind === "moved") return ok(outsideMonth ? "Aula remarcada. Atenção: ficou fora do mês da aula original (contrato, 6.2)." : "Aula remarcada.");
  return ok("Aula extra marcada.");
}

/** Desfaz uma mudança (a aula volta ao horário normal) ou apaga uma aula extra. */
export async function deleteChangeAction(studentId: string, changeId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(studentId).success || !id.safeParse(changeId).success) return INVALID;
  const { error } = await ctx.supabase.from("lesson_changes").delete().eq("id", changeId).eq("student_id", studentId);
  if (error) return fail(messages.error.saveFailed);
  refresh(studentId);
  return ok("Mudança desfeita.");
}
