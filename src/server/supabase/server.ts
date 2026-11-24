import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/config/env";

/**
 * Cliente Supabase do SERVIDOR, em nome do usuário logado: as políticas RLS valem.
 * É o cliente padrão para ler e gravar dados. Criar um por requisição (nunca global).
 */
export async function createClient() {
  if (!supabaseEnv) throw new Error("Supabase não configurado (NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY).");
  const cookieStore = await cookies();

  return createServerClient(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // chamado de um Server Component (cookies só leitura): o proxy já renova a sessão
        }
      },
    },
  });
}
