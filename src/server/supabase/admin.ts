import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/config/env";

/**
 * Cliente com a chave SECRETA (service role): IGNORA o RLS. Usar somente em Server Actions e
 * rotas depois de conferir o papel com requireRole("teacher"), e só para o que o RLS não permite
 * ao usuário (convidar aluno, promover professora). Nunca importar em código de navegador:
 * o "server-only" acima quebra o build se isso acontecer.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseEnv || !secret) {
    throw new Error("Chave secreta do Supabase ausente (SUPABASE_SECRET_KEY). Ver docs/BACKEND.md.");
  }
  return createSupabaseClient(supabaseEnv.url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
