import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { createClient } from "@/server/supabase/server";

/**
 * Destino dos links enviados por e-mail (convite do aluno e recuperação de senha).
 * O e-mail leva `token_hash` e `type`; aqui trocamos por uma sessão e mandamos a pessoa
 * criar a senha. Configurar os modelos de e-mail do Supabase conforme docs/BACKEND.md.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const fail = () => NextResponse.redirect(new URL(`${routes.auth.login}?erro=link`, request.url));
  if (backendMode !== "supabase" || !tokenHash || !type) return fail();

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return fail();

  // só destinos internos fixos: convite e recuperação terminam em "definir senha"
  return NextResponse.redirect(new URL(routes.auth.setPassword, request.url));
}
