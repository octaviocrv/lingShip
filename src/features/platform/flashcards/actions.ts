"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { routes } from "@/config/routes";
import type { ActionState, ReviewResult } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { isMissingSchema } from "@/server/repositories/lessons";
import { createClient } from "@/server/supabase/server";

/**
 * Ações da revisão espaçada. A professora cria, edita, pausa e exclui cartões (requireRole +
 * RLS). O aluno só responde, pela função review_flashcard() do banco, que confere o dono.
 */

type Result = NonNullable<ActionState>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Result => ({ ok: false, message });
const DEMO = fail("Modo demonstração: nada é salvo.");
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");
const PENDING = fail("A revisão espaçada ainda não está ativa no banco (falta aplicar a migração 20261201000000_revisao_espacada).");

const id = z.uuid();

const cardSchema = z.object({
  front: z.string().trim().min(1, "Escreva a frente do cartão.").max(500, "Use até 500 caracteres na frente."),
  back: z.string().trim().min(1, "Escreva o verso do cartão.").max(2000, "Use até 2000 caracteres no verso."),
  example: z.string().trim().max(1000, "Use até 1000 caracteres no exemplo."),
  category: z.enum(["vocabulary", "expression", "structure"]),
  sessionId: z.union([z.uuid(), z.literal("")]),
});
export type FlashcardInput = z.input<typeof cardSchema>;

async function teacher(studentId: string) {
  const session = await requireRole("teacher");
  if (session.demo) return null;
  if (!id.safeParse(studentId).success) return "invalid" as const;
  return { session, supabase: await createClient() };
}

function refresh(studentId: string) {
  revalidatePath(routes.platform.teacher.students, "layout");
  revalidatePath(routes.platform.teacher.student(studentId));
  revalidatePath(routes.platform.student.review);
  revalidatePath(routes.platform.student.home);
}

/** Cria (cardId nulo) ou edita um cartão do aluno. Cartão novo entra para revisar hoje. */
export async function saveFlashcardAction(studentId: string, cardId: string | null, input: FlashcardInput): Promise<Result> {
  const ctx = await teacher(studentId);
  if (!ctx) return DEMO;
  if (ctx === "invalid" || (cardId && !id.safeParse(cardId).success)) return INVALID;
  const parsed = cardSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Confira os campos do cartão.");
  const v = parsed.data;
  const row = { front: v.front, back: v.back, example: v.example || null, category: v.category, session_id: v.sessionId || null };

  const { error } = cardId
    ? await ctx.supabase.from("flashcards").update(row).eq("id", cardId).eq("student_id", studentId)
    : await ctx.supabase.from("flashcards").insert({ ...row, student_id: studentId, created_by: ctx.session.userId });
  if (isMissingSchema(error)) return PENDING;
  if (error) return fail(error.message.includes("outro aluno") ? "Esse encontro é de outro aluno." : "Não foi possível salvar o cartão.");
  refresh(studentId);
  return ok(cardId ? "Cartão atualizado." : "Cartão criado. Ele já aparece na revisão de hoje do aluno.");
}

/** Pausa (some da revisão do aluno) ou retoma um cartão. */
export async function setFlashcardStatusAction(studentId: string, cardId: string, status: "active" | "paused"): Promise<Result> {
  const ctx = await teacher(studentId);
  if (!ctx) return DEMO;
  if (ctx === "invalid" || !id.safeParse(cardId).success || !["active", "paused"].includes(status)) return INVALID;
  const { error } = await ctx.supabase.from("flashcards").update({ status }).eq("id", cardId).eq("student_id", studentId);
  if (isMissingSchema(error)) return PENDING;
  if (error) return fail("Não foi possível mudar o cartão.");
  refresh(studentId);
  return ok(status === "paused" ? "Cartão pausado: não aparece mais na revisão do aluno." : "Cartão retomado.");
}

/** Recomeça a agenda do cartão (volta a "novo", para revisar hoje). O histórico de respostas fica. */
export async function restartFlashcardAction(studentId: string, cardId: string): Promise<Result> {
  const ctx = await teacher(studentId);
  if (!ctx) return DEMO;
  if (ctx === "invalid" || !id.safeParse(cardId).success) return INVALID;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const { error } = await ctx.supabase.from("flashcards").update({ step: 0, due_on: today }).eq("id", cardId).eq("student_id", studentId);
  if (isMissingSchema(error)) return PENDING;
  if (error) return fail("Não foi possível recomeçar o cartão.");
  refresh(studentId);
  return ok("Cartão recomeçado: volta para a revisão de hoje.");
}

/** Exclui o cartão e o histórico de respostas dele. */
export async function deleteFlashcardAction(studentId: string, cardId: string): Promise<Result> {
  const ctx = await teacher(studentId);
  if (!ctx) return DEMO;
  if (ctx === "invalid" || !id.safeParse(cardId).success) return INVALID;
  const { error } = await ctx.supabase.from("flashcards").delete().eq("id", cardId).eq("student_id", studentId);
  if (isMissingSchema(error)) return PENDING;
  if (error) return fail("Não foi possível excluir o cartão.");
  refresh(studentId);
  return ok("Cartão excluído.");
}

/** Resposta do aluno: "again" (de novo, volta para amanhã) ou "good" (lembrei, avança a agenda). */
export async function reviewFlashcardAction(cardId: string, result: ReviewResult): Promise<Result & { nextDue?: string }> {
  const session = await requireRole("student");
  if (session.demo) return DEMO;
  if (!id.safeParse(cardId).success || !["again", "good"].includes(result)) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_flashcard", { p_flashcard: cardId, p_result: result });
  if (error && ["PGRST202", "42883"].includes(error.code ?? "")) return PENDING;
  if (error) return fail("Não foi possível registrar a resposta. Tente de novo.");
  const row = (Array.isArray(data) ? data[0] : data) as { new_step: number; next_due: string } | undefined;
  revalidatePath(routes.platform.student.home);
  revalidatePath(routes.platform.student.review);
  return { ok: true, message: result === "good" ? "Boa! Próxima revisão mais adiante." : "Esse volta amanhã.", nextDue: row?.next_due };
}
