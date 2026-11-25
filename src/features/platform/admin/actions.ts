"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { siteUrl } from "@/config/env";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { requireAdmin } from "@/server/auth/session";
import { createAdminClient } from "@/server/supabase/admin";
import { createClient } from "@/server/supabase/server";

/** Acesso de contas é responsabilidade administrativa; a professora não chama esta ação. */
export async function inviteStudentAction(studentId: string): Promise<ActionState> {
  const session = await requireAdmin();
  if (session.demo) return { ok: false, message: "Modo demonstração: nenhum convite é enviado." };
  if (!z.uuid().safeParse(studentId).success) return { ok: false, message: "Aluno inválido." };
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("id, email, is_minor, profile_id").eq("id", studentId).maybeSingle();
  if (!student) return { ok: false, message: "Aluno não encontrado." };
  if (student.profile_id) return { ok: false, message: "Este aluno já tem acesso." };
  if (!student.email) return { ok: false, message: "Cadastre o e-mail do aluno antes de convidar." };
  if (student.is_minor) {
    const { count } = await supabase.from("consents").select("id", { count: "exact", head: true }).eq("student_id", studentId).eq("purpose", "tratamento_de_dados").is("revoked_at", null);
    if (!count) return { ok: false, message: "Aluno menor de idade: registre o consentimento do responsável antes de convidar." };
  }
  const { error } = await createAdminClient().auth.admin.inviteUserByEmail(student.email, { redirectTo: `${siteUrl}${routes.auth.confirm}` });
  if (error) return { ok: false, message: error.status === 422 || /already/i.test(error.message) ? "Já existe uma conta com este e-mail." : "Não foi possível enviar o convite agora." };
  revalidatePath(routes.platform.admin.students);
  return { ok: true, message: `Convite enviado para ${student.email}.` };
}
