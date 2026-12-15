import "server-only";
import { timed } from "../perf";
import { cache } from "react";
import { redirect } from "next/navigation";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { student as demoStudent } from "@/features/platform/content/student";
import { teacher as demoTeacher } from "@/features/platform/content/teacher";
import type { Role, Session } from "@/domain/types";
import { createClient } from "../supabase/server";

/** Início de cada papel. */
export const homeFor = (role: Role) =>
  role === "teacher" ? routes.platform.teacher.home : role === "admin" ? routes.platform.admin.home : routes.platform.student.home;

/**
 * Equipe = professora e administração técnica. Os papéis continuam separados (cada um abre no
 * próprio painel), mas a equipe entra nos dois painéis: a separação é de PAINEL, não de permissão.
 */
export const isStaff = (role: Role) => role === "teacher" || role === "admin";

/**
 * Sessão do usuário atual, ou null. É a ÚNICA fonte de "quem é e o que pode" no servidor
 * (camada de acesso a dados). O papel vem do banco (`profiles.role`), nunca do navegador.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (backendMode !== "supabase") return null;

  const supabase = await createClient();
  const { data } = await timed("sessão.getClaims", supabase.auth.getClaims());
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await timed("sessão.perfil", supabase.from("profiles").select("role, full_name, email, avatar_path").eq("id", userId).maybeSingle());
  // conta sem perfil = estado inconsistente: tratar como não autenticado
  if (!profile) return null;

  let studentId: string | null = null;
  if (profile.role === "student") {
    const { data: student } = await supabase.from("students").select("id").eq("profile_id", userId).maybeSingle();
    studentId = student?.id ?? null;
  }

  let avatarUrl: string | null = null;
  if (profile.avatar_path) {
    const { data: signed } = await timed("sessão.avatar", supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, 60 * 60 * 3));
    avatarUrl = signed?.signedUrl ?? null;
  }

  return { userId, role: profile.role as Role, fullName: profile.full_name, email: profile.email, studentId, avatarUrl, demo: false };
});

/**
 * Exige um papel. Sem sessão -> login; papel errado -> início do papel correto.
 * No modo demonstração devolve uma sessão fictícia do papel pedido (sem dado real).
 */
export async function requireRole(role: Role): Promise<Session> {
  if (backendMode === "demo") {
    const who = role === "teacher" ? demoTeacher : demoStudent; // demo não tem admin (requireAdmin não roda em demo)
    return { userId: "demo", role, fullName: who.name, email: "demo@exemplo.com", studentId: null, demo: true };
  }
  if (backendMode === "unavailable") redirect(routes.auth.login);

  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  // painel da professora: a administração técnica também entra
  const allowed = role === "teacher" ? isStaff(session.role) : session.role === role;
  if (!allowed) redirect(homeFor(session.role));
  return session;
}

/** Qualquer pessoa logada (aluno, professora ou admin): usado nas ações da própria conta. */
export async function requireMember(): Promise<Session> {
  if (backendMode === "demo") return requireRole("student");
  if (backendMode === "unavailable") redirect(routes.auth.login);
  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  return session;
}

/** Exige a equipe no painel técnico (admin ou professora). Aluno volta para o próprio início. */
export async function requireAdmin(): Promise<Session> {
  if (backendMode !== "supabase") redirect(routes.auth.login);
  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  if (!isStaff(session.role)) redirect(homeFor(session.role));
  return session;
}
