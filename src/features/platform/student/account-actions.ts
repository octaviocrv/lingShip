"use server";

import { revalidatePath } from "next/cache";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseEnv } from "@/config/env";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { newPasswordSchema } from "@/features/auth/validation";
import { requireRole } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";

/**
 * Ações das Configurações do aluno. Só mexem na conta do próprio aluno logado:
 * o nome fica em `profiles.full_name` (única coluna que o aluno pode alterar, por privilégio de
 * coluna + RLS) e a senha no Supabase Auth.
 */

const DEMO: ActionState = { ok: false, message: "Modo demonstração: nada é salvo." };

const nameSchema = z.object({
  fullName: z.string().trim().min(2, "Digite seu nome.").max(120, "Use até 120 caracteres."),
});

export async function updateMyNameAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireRole("student");
  if (session.demo) return DEMO;
  const parsed = nameSchema.safeParse({ fullName: formData.get("fullName") });
  if (!parsed.success) return { ok: false, message: "Confira o nome.", fieldErrors: { fullName: parsed.error.issues[0]?.message ?? "" } };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", session.userId);
  if (error) return { ok: false, message: "Não foi possível salvar o nome agora. Tente novamente em instantes." };
  revalidatePath(routes.platform.student.home, "layout");
  return { ok: true, message: "Nome atualizado." };
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Digite a senha que você usa hoje.").max(200),
    next: newPasswordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "As duas senhas novas não são iguais." })
  .refine((v) => v.next !== v.current, { path: ["next"], message: "A senha nova precisa ser diferente da atual." });

export async function changeMyPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireRole("student");
  if (session.demo || !supabaseEnv) return DEMO;
  const parsed = passwordSchema.safeParse({ current: formData.get("current"), next: formData.get("next"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Confira os campos de senha.", fieldErrors };
  }

  // confere a senha atual num cliente sem cookies: não mexe na sessão aberta no navegador
  const verifier = createStatelessClient(supabaseEnv.url, supabaseEnv.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await verifier.auth.signInWithPassword({ email: session.email, password: parsed.data.current });
  if (wrong) {
    if (wrong.status === 429) return { ok: false, message: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." };
    return { ok: false, message: "A senha atual não confere.", fieldErrors: { current: "A senha atual não confere." } };
  }
  await verifier.auth.signOut({ scope: "local" });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.next });
  if (error) return { ok: false, message: "Não foi possível trocar a senha agora. Tente novamente em instantes." };
  return { ok: true, message: "Senha trocada. Use a nova senha no próximo acesso." };
}
