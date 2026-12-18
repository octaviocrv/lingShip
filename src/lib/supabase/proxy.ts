import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/config/env";

/**
 * Renova a sessão do Supabase a cada requisição (cookies) e informa se há usuário autenticado.
 * `getClaims()` valida a assinatura do token; não confiar em `getSession()` no servidor.
 * Esta checagem é só OTIMISTA (para redirecionar cedo). A autorização de verdade acontece em
 * server/auth/session.ts e nas políticas RLS do banco.
 */
export async function updateSession(request: NextRequest, verifyProfile = false) {
  let response = NextResponse.next({ request });
  if (!supabaseEnv) return { response, isAuthenticated: false };

  const supabase = createServerClient(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { response, isAuthenticated: false };
  if (!verifyProfile) return { response, isAuthenticated: true };

  // No login, confirme que a conta ainda existe e tem um papel ativo. Isso evita
  // redirecionar em ciclo quem guarda um token antigo de uma conta excluída.
  const { data: current } = await supabase.auth.getUser();
  if (!current.user) return { response, isAuthenticated: false };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", current.user.id).maybeSingle();
  return { response, isAuthenticated: profile?.role === "student" || profile?.role === "teacher" };
}
