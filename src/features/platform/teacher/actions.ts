"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";

/**
 * Ações da professora (Server Actions). TODAS começam por requireRole("teacher"): o botão
 * escondido na tela não é proteção, a conferência é aqui e, de novo, no RLS do banco.
 */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value));

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome do aluno.").max(120),
  email: z
    .string()
    .trim()
    .max(254)
    .transform((value) => (value === "" ? null : value.toLowerCase()))
    .pipe(z.email("Esse e-mail não parece correto.").nullable()),
  phone: optionalText(40),
  goal: optionalText(500),
  isMinor: z.boolean(),
});

export async function createStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireRole("teacher");
  if (session.demo) return { ok: false, message: "Modo demonstração: nada é salvo." };

  const parsed = createStudentSchema.safeParse({
    fullName: formData.get("fullName") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    goal: formData.get("goal") ?? "",
    isMinor: formData.get("isMinor") === "on",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: messages.error.checkFields, fieldErrors };
  }

  const { fullName, email, phone, goal, isMinor } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("students").insert({
    full_name: fullName,
    display_name: fullName.split(" ")[0],
    email,
    phone,
    goal,
    is_minor: isMinor,
    started_on: new Date().toISOString().slice(0, 10),
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Já existe um aluno com esse e-mail.", fieldErrors: { email: "E-mail já cadastrado." } };
    }
    return { ok: false, message: messages.error.saveFailed };
  }

  revalidatePath(routes.platform.teacher.students);
  return { ok: true, message: `${fullName} foi cadastrado.` };
}

/** Publica (ou volta para rascunho) tudo o que está registrado para o aluno: aulas e produções. */
export async function setStudentContentStatusAction(studentId: string, to: "published" | "draft"): Promise<ActionState> {
  const session = await requireRole("teacher");
  if (session.demo) return { ok: false, message: "Modo demonstração: nada é salvo." };
  if (!z.uuid().safeParse(studentId).success) return { ok: false, message: "Aluno inválido." };

  const from = to === "published" ? "draft" : "published";
  const supabase = await createClient();
  const [sessions, productions] = await Promise.all([
    supabase.from("sessions").update({ status: to }).eq("student_id", studentId).eq("status", from),
    supabase.from("productions").update({ status: to }).eq("student_id", studentId).eq("status", from),
  ]);
  if (sessions.error || productions.error) return { ok: false, message: messages.error.saveFailed };

  revalidatePath(routes.platform.teacher.student(studentId));
  revalidatePath(routes.platform.teacher.students);
  return { ok: true, message: to === "published" ? "Conteúdo publicado para o aluno." : "Conteúdo voltou para rascunho." };
}

/** Publica ou despublica UMA produção. */
export async function setProductionStatusAction(
  productionId: string,
  studentId: string,
  to: "published" | "draft",
): Promise<ActionState> {
  const session = await requireRole("teacher");
  if (session.demo) return { ok: false, message: "Modo demonstração: nada é salvo." };
  if (!z.uuid().safeParse(productionId).success || !z.uuid().safeParse(studentId).success) {
    return { ok: false, message: "Item inválido." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("productions").update({ status: to }).eq("id", productionId).eq("student_id", studentId);
  if (error) return { ok: false, message: messages.error.saveFailed };

  revalidatePath(routes.platform.teacher.student(studentId));
  return { ok: true, message: "Atualizado." };
}

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome do aluno.").max(120, "Use até 120 caracteres."),
  displayName: z.string().trim().min(1, "Informe como o aluno é chamado.").max(60, "Use até 60 caracteres."),
  email: createStudentSchema.shape.email,
  phone: optionalText(40),
  occupation: optionalText(200),
  startedOn: z.union([z.iso.date(), z.literal("")]).transform((v) => v || null),
  status: z.enum(["active", "paused", "ended"]),
  isMinor: z.boolean(),
});
export type UpdateStudentInput = z.input<typeof updateStudentSchema>;

/**
 * Edita o cadastro do aluno (ficha). Não mexe na conta de acesso: se o aluno já criou a conta,
 * o e-mail de login continua o mesmo (o vínculo é pelo profile_id).
 */
export async function updateStudentAction(studentId: string, input: UpdateStudentInput): Promise<NonNullable<ActionState>> {
  const session = await requireRole("teacher");
  if (session.demo) return { ok: false, message: "Modo demonstração: nada é salvo." };
  if (!z.uuid().safeParse(studentId).success) return { ok: false, message: "Aluno inválido." };
  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? messages.error.checkFields };
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .update({ full_name: v.fullName, display_name: v.displayName, email: v.email, phone: v.phone, occupation: v.occupation, started_on: v.startedOn, status: v.status, is_minor: v.isMinor })
    .eq("id", studentId)
    .select("id")
    .single();
  if (error?.code === "23505") return { ok: false, message: "Já existe outro aluno com esse e-mail." };
  if (error || !data) return { ok: false, message: messages.error.saveFailed };

  revalidatePath(routes.platform.teacher.students, "layout");
  revalidatePath(routes.platform.teacher.home);
  return { ok: true, message: "Cadastro atualizado." };
}
