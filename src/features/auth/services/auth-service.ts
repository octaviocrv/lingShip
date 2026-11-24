import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { loginContent } from "../content/login";
import { requestPasswordResetAction, signInAction, updatePasswordAction } from "../actions";
import type { AuthResult, AuthService } from "../types";

/**
 * Serviço de autenticação usado pelas telas. Fala com o Supabase através de Server Actions
 * (features/auth/actions.ts): a sessão fica em cookies do servidor, a senha não passa por
 * nenhum serviço de terceiros e a regra de validação vale no servidor.
 */
const network: AuthResult = { ok: false, code: "network", message: loginContent.errors.network };

/** Chamadas ao servidor podem falhar por rede: nunca deixar a tela sem resposta. */
async function guard(run: () => Promise<AuthResult>): Promise<AuthResult> {
  try {
    return await run();
  } catch {
    return network;
  }
}

const liveAuthService: AuthService = {
  signIn: (credentials, next) => guard(() => signInAction(credentials, next)),
  signInWithProvider: () =>
    Promise.resolve({ ok: false, code: "unavailable", message: loginContent.notices.provider }),
  requestPasswordReset: (email) => guard(() => requestPasswordResetAction(email)),
  updatePassword: (password) => guard(() => updatePasswordAction(password)),
};

/**
 * Modo DEMONSTRAÇÃO (NEXT_PUBLIC_DEMO_MODE=true, sem Supabase): "Entrar" leva direto para a
 * área do aluno fictícia. Nunca é usado quando o Supabase está configurado.
 */
const enterDemo = (): Promise<AuthResult> => Promise.resolve({ ok: true, redirectTo: routes.platform.student.home });

const demoAuthService: AuthService = {
  signIn: enterDemo,
  signInWithProvider: enterDemo,
  requestPasswordReset: () => Promise.resolve({ ok: true, message: loginContent.notices.demo }),
  updatePassword: enterDemo,
};

export const authService: AuthService = backendMode === "demo" ? demoAuthService : liveAuthService;

/** Validação dos campos na tela: ligada com backend real, desligada só na demonstração. */
export const validateLoginFields = backendMode !== "demo";
