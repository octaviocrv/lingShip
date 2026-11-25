"use server";

import { redirect } from "next/navigation";
import { backendMode, siteUrl } from "@/config/env";
import { routes } from "@/config/routes";
import { createClient } from "@/server/supabase/server";
import { homeFor } from "@/server/auth/session";
import type { Role } from "@/domain/types";
import { loginContent } from "./content/login";
import { emailSchema, newPasswordSchema, safeNext, signInSchema } from "./validation";
import type { AuthResult } from "./types";

const unavailable: AuthResult = { ok: false, code: "unavailable", message: loginContent.notices.unavailable };

/** Entrar com e-mail e senha. A sessão fica em cookies do servidor (HttpOnly). */
export async function signInAction(input: { email: string; password: string }, next?: string | null): Promise<AuthResult> {
  if (backendMode !== "supabase") return unavailable;

  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "invalid-input", message: parsed.error.issues[0]?.message ?? loginContent.errors.generic };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error || !data.user) {
    if (error?.status === 429) return { ok: false, code: "rate-limited", message: loginContent.errors.rateLimited };
    // mesma mensagem para "e-mail não existe" e "senha errada": não revela quem é aluno
    return { ok: false, code: "invalid-credentials", message: loginContent.errors.invalidCredentials };
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (!profile) {
    await supabase.auth.signOut();
    return { ok: false, code: "unavailable", message: loginContent.errors.noProfile };
  }

  const role = profile.role as Role;
  const requested = safeNext(next);
  // só honra o destino pedido se for da área do papel (aluno não "aterrissa" na área da professora)
  const redirectTo = requested && (requested.startsWith(homeFor(role)) || requested.startsWith("/aula/")) ? requested : homeFor(role);
  return { ok: true, redirectTo };
}

export async function signOutAction() {
  if (backendMode === "supabase") {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect(routes.auth.login);
}

/** Envia o e-mail de recuperação. A resposta é sempre a mesma, exista a conta ou não. */
export async function requestPasswordResetAction(email: string): Promise<AuthResult> {
  if (backendMode !== "supabase") return unavailable;

  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, code: "invalid-input", message: parsed.error.issues[0]?.message ?? "" };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl}/auth/confirm?next=${encodeURIComponent(routes.auth.setPassword)}`,
  });
  if (error?.status === 429) return { ok: false, code: "rate-limited", message: loginContent.errors.rateLimited };
  return { ok: true, message: loginContent.notices.resetSent };
}

/** Define a senha de quem acabou de aceitar o convite ou abriu o link de recuperação. */
export async function updatePasswordAction(password: string): Promise<AuthResult> {
  if (backendMode !== "supabase") return unavailable;

  const parsed = newPasswordSchema.safeParse(password);
  if (!parsed.success) return { ok: false, code: "invalid-input", message: parsed.error.issues[0]?.message ?? "" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { ok: false, code: "invalid-credentials", message: loginContent.errors.linkExpired };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, code: "invalid-input", message: loginContent.errors.generic };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.claims.sub).maybeSingle();
  return { ok: true, redirectTo: homeFor((profile?.role as Role | undefined) ?? "student") };
}
