/**
 * Modo de funcionamento do backend, decidido só por variáveis de ambiente PÚBLICAS (assim o
 * mesmo valor vale no servidor, no navegador e no proxy).
 *
 *  - "supabase":    há URL e chave pública do Supabase. Login e dados são reais.
 *  - "demo":        sem Supabase e com NEXT_PUBLIC_DEMO_MODE=true. Entra direto na plataforma com dados
 *                   fictícios (apresentações e desenvolvimento das telas). Nunca vale com Supabase ligado.
 *  - "unavailable": sem Supabase e sem demo. Falha FECHADA: a plataforma não abre. É o padrão de
 *                   produção, para nunca expor dados de demonstração por esquecimento de configuração.
 *
 * Segredos (SUPABASE_SECRET_KEY) NÃO passam por aqui: ficam em server/supabase/admin.ts.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseEnv = url && publishableKey ? { url, publishableKey } : null;

export type BackendMode = "supabase" | "demo" | "unavailable";

export const backendMode: BackendMode = supabaseEnv
  ? "supabase"
  : process.env.NEXT_PUBLIC_DEMO_MODE === "true"
    ? "demo"
    : "unavailable";

export const isDemo = backendMode === "demo";

/** URL pública do site (links de convite e recuperação de senha). */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
