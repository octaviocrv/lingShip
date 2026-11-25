import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "@/config/env";

/**
 * Cliente Supabase do NAVEGADOR. Só para enviar arquivo grande direto ao Storage com uma URL
 * assinada que o servidor acabou de gerar (o arquivo não passa pelo Next). Nunca para ler ou
 * gravar tabelas: isso é feito em Server Actions, com o RLS do usuário.
 */
export function createBrowserSupabase() {
  if (!supabaseEnv) throw new Error("Supabase não configurado.");
  return createBrowserClient(supabaseEnv.url, supabaseEnv.publishableKey);
}
