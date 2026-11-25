"use server";

import { revalidatePath } from "next/cache";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseEnv } from "@/config/env";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { newPasswordSchema } from "@/features/auth/validation";
import { requireMember } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";

/**
 * Ações das Configurações de conta (aluno e equipe). Só mexem na conta de quem está logado:
 * o nome fica em `profiles.full_name` (única coluna que o aluno pode alterar, por privilégio de
 * coluna + RLS) e a senha no Supabase Auth.
 */

const DEMO: ActionState = { ok: false, message: "Modo demonstração: nada é salvo." };

const nameSchema = z.object({
  fullName: z.string().trim().min(2, "Digite seu nome.").max(120, "Use até 120 caracteres."),
});

export async function updateMyNameAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireMember();
  if (session.demo) return DEMO;
  const parsed = nameSchema.safeParse({ fullName: formData.get("fullName") });
  if (!parsed.success) return { ok: false, message: "Confira o nome.", fieldErrors: { fullName: parsed.error.issues[0]?.message ?? "" } };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", session.userId);
  if (error) return { ok: false, message: "Não foi possível salvar o nome agora. Tente novamente em instantes." };
  revalidatePath(routes.platform.root, "layout");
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
  const session = await requireMember();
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

const AVATAR_BUCKET = "avatars";
const AVATAR_TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** Envia a foto de perfil. O navegador já reduz a imagem antes; aqui só conferimos tipo e tamanho. */
export async function updateMyAvatarAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireMember();
  if (session.demo) return DEMO;
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Escolha uma foto." };
  const ext = AVATAR_TYPES[file.type];
  if (!ext) return { ok: false, message: "Use uma imagem JPG, PNG ou WebP." };
  if (file.size > AVATAR_MAX_BYTES) return { ok: false, message: "A foto é grande demais. Use uma de até 2 MB." };

  const supabase = await createClient();
  const { data: current } = await supabase.from("profiles").select("avatar_path").eq("id", session.userId).maybeSingle();
  const path = `${session.userId}/avatar-${Date.now()}.${ext}`;
  const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, { contentType: file.type });
  if (up.error) return { ok: false, message: "Não foi possível enviar a foto agora. Tente novamente em instantes." };
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", session.userId);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { ok: false, message: "Não foi possível salvar a foto agora. Tente novamente em instantes." };
  }
  if (current?.avatar_path) await supabase.storage.from(AVATAR_BUCKET).remove([current.avatar_path]);
  revalidatePath(routes.platform.root, "layout");
  return { ok: true, message: "Foto atualizada." };
}

export async function removeMyAvatarAction(): Promise<ActionState> {
  const session = await requireMember();
  if (session.demo) return DEMO;
  const supabase = await createClient();
  const { data: current } = await supabase.from("profiles").select("avatar_path").eq("id", session.userId).maybeSingle();
  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", session.userId);
  if (error) return { ok: false, message: "Não foi possível remover a foto agora." };
  if (current?.avatar_path) await supabase.storage.from(AVATAR_BUCKET).remove([current.avatar_path]);
  revalidatePath(routes.platform.root, "layout");
  return { ok: true, message: "Foto removida." };
}
