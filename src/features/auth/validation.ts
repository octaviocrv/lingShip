import { z } from "zod";

/** Regras de formulário compartilhadas entre a tela (feedback imediato) e o servidor (a regra valendo). */
export const emailSchema = z
  .string()
  .trim()
  .min(1, "Digite o e-mail da sua conta.")
  .max(254)
  .pipe(z.email("Esse e-mail parece incompleto. Use o formato nome@exemplo.com."));

export const passwordSchema = z.string().min(1, "Digite sua senha para entrar.").max(200);

export const signInSchema = z.object({ email: emailSchema, password: passwordSchema });

/** Mesma exigência mínima configurada no Supabase (config.toml: minimum_password_length). */
export const MIN_PASSWORD_LENGTH = 10;
export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres. Misturar letras e números deixa a senha mais segura.`)
  .max(200, "Essa senha é longa demais. Use até 200 caracteres.");

/** Aceita só caminhos internos da plataforma (evita redirecionar para site de terceiros). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  // /aula/<endereço> é a entrada da aula particular: depois do login o aluno segue direto para ela
  const allowed = next.startsWith("/plataforma") || /^\/aula\/[a-z0-9-]+$/.test(next);
  return allowed && !next.startsWith("//") && !next.includes("\\") ? next : null;
}
