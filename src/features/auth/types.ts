/**
 * Contrato do acesso à plataforma. A tela (LoginForm) só conhece `AuthService`; quem fala com o
 * Supabase é a implementação em services/ (via Server Actions, para a sessão ficar em cookies
 * seguros do servidor). Trocar de provedor = trocar a implementação, sem mexer nos componentes.
 */

export type Credentials = {
  email: string;
  password: string;
};

/** Provedores de login social exibidos na tela. */
export type SocialProvider = "google" | "apple";

export type AuthErrorCode = "invalid-credentials" | "invalid-input" | "unavailable" | "network" | "rate-limited";

/** `redirectTo` = navegar para lá; `message` = apenas avisar (ex.: e-mail de recuperação enviado). */
export type AuthResult =
  | { ok: true; redirectTo?: string; message?: string }
  | { ok: false; code: AuthErrorCode; message: string };

export interface AuthService {
  signIn(credentials: Credentials, next?: string | null): Promise<AuthResult>;
  signInWithProvider(provider: SocialProvider): Promise<AuthResult>;
  requestPasswordReset(email: string): Promise<AuthResult>;
  updatePassword(password: string): Promise<AuthResult>;
}
