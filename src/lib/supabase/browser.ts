import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "@/config/env";

/**
 * Cliente Supabase do NAVEGADOR para enviar arquivos ao Storage e assinar prévias privadas
 * quando entram na tela. Nunca lê nem grava tabelas: isso é feito em Server Actions, com RLS.
 */
export function createBrowserSupabase() {
  if (!supabaseEnv) throw new Error("Supabase não configurado.");
  return createBrowserClient(supabaseEnv.url, supabaseEnv.publishableKey);
}
