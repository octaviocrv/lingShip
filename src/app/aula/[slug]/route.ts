import { notFound } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { routes } from "@/config/routes";
import { getSession, isStaff } from "@/server/auth/session";
import { resolveLessonLink } from "@/server/repositories/lessons";

export const dynamic = "force-dynamic";

/**
 * Entrada da aula particular: /aula/<endereço-do-aluno>.
 *  - sem login: vai para o login e volta aqui;
 *  - aluno: só encontra o PRÓPRIO endereço (o RLS esconde os outros, que dão 404);
 *  - equipe (professora ou admin): abre o Meet de qualquer aluno;
 *  - sem link cadastrado: explica em vez de falhar.
 * O endereço é relativo: funciona em qualquer domínio onde a plataforma estiver publicada.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) notFound();

  const session = await getSession();
  if (!session) {
    const login = new URL(routes.auth.login, request.url);
    login.searchParams.set("next", routes.lesson(slug));
    return NextResponse.redirect(login);
  }
  if (session.role !== "student" && !isStaff(session.role)) notFound();

  const link = await resolveLessonLink(slug);
  if (!link) notFound();

  if (!link.meetUrl) {
    const back =
      isStaff(session.role)
        ? routes.platform.teacher.schedule(link.studentId, "link") // abre o cadastro do link na Visão geral
        : `${routes.platform.student.classes}?aviso=sem-link`;
    return NextResponse.redirect(new URL(back, request.url));
  }

  // 302 sem cache: trocar o link na ficha vale já na próxima entrada
  return NextResponse.redirect(link.meetUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
}
