import { NextResponse, type NextRequest } from "next/server";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Porteiro da plataforma (Next 16: `proxy` substitui o antigo `middleware`).
 * Só decide "tem sessão ou não"; o papel (aluno/professora) é conferido no servidor,
 * em requireRole() (server/auth/session.ts), e os dados são protegidos pelo RLS.
 */
export async function proxy(request: NextRequest) {
  if (backendMode === "demo") return NextResponse.next();

  const { pathname } = request.nextUrl;
  const protectedArea = pathname.startsWith(routes.platform.root);

  if (backendMode === "unavailable") {
    if (protectedArea) return NextResponse.redirect(new URL(routes.auth.login, request.url));
    return NextResponse.next();
  }

  const { response, isAuthenticated } = await updateSession(request, pathname === routes.auth.login);

  if (protectedArea && !isAuthenticated) {
    const login = new URL(routes.auth.login, request.url);
    login.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  if (pathname === routes.auth.login && isAuthenticated) {
    const redirect = NextResponse.redirect(new URL(routes.platform.root, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/plataforma/:path*", "/login", "/definir-senha"],
};
