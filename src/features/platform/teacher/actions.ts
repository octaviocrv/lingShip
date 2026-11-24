"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { siteUrl } from "@/config/env";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { createAdminClient } from "@/server/supabase/admin";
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

/** Convida o aluno por e-mail: ele recebe o link, cria a senha e já cai vinculado ao cadastro. */
export async function inviteStudentAction(studentId: string): Promise<ActionState> {
  const session = await requireRole("teacher");
  if (session.demo) return { ok: false, message: "Modo demonstração: nenhum convite é enviado." };
  if (!z.uuid().safeParse(studentId).success) return { ok: false, message: "Aluno inválido." };

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, email, is_minor, profile_id")
    .eq("id", studentId)
    .maybeSingle();
  if (!student) return { ok: false, message: "Aluno não encontrado." };
  if (student.profile_id) return { ok: false, message: "Este aluno já tem acesso." };
  if (!student.email) return { ok: false, message: "Cadastre o e-mail do aluno antes de convidar." };

  // menor de idade: só abre conta com consentimento do responsável registrado (LGPD)
  if (student.is_minor) {
    const { count } = await supabase
      .from("consents")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .eq("purpose", "tratamento_de_dados")
      .is("revoked_at", null);
    if (!count) {
      return { ok: false, message: "Aluno menor de idade: registre o consentimento do responsável antes de convidar." };
    }
  }

  // a conta nasce no Auth; o gatilho do banco cria o perfil (como aluno) e vincula pelo e-mail
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(student.email, {
    redirectTo: `${siteUrl}${routes.auth.confirm}`,
  });
  if (error) {
    if (error.status === 422 || /already/i.test(error.message)) return { ok: false, message: "Já existe uma conta com este e-mail." };
    return { ok: false, message: "Não foi possível enviar o convite agora." };
  }

  revalidatePath(routes.platform.teacher.student(studentId));
  revalidatePath(routes.platform.teacher.students);
  return { ok: true, message: `Convite enviado para ${student.email}.` };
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
