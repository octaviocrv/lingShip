import "server-only";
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
  role === "student" ? routes.platform.student.home : routes.platform.teacher.home;

/**
 * Sessão do usuário atual, ou null. É a ÚNICA fonte de "quem é e o que pode" no servidor
 * (camada de acesso a dados). O papel vem do banco (`profiles.role`), nunca do navegador.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (backendMode !== "supabase") return null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase.from("profiles").select("role, full_name, email, avatar_path").eq("id", userId).maybeSingle();
  // conta sem perfil = estado inconsistente: tratar como não autenticado
  if (!profile) return null;

  let studentId: string | null = null;
  if (profile.role === "student") {
    const { data: student } = await supabase.from("students").select("id").eq("profile_id", userId).maybeSingle();
    studentId = student?.id ?? null;
  }

  let avatarUrl: string | null = null;
  if (profile.avatar_path) {
    const { data: signed } = await supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, 60 * 60 * 3);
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
    return { userId: "demo", role, fullName: who.name, email: "demo@exemplo.com", studentId: null, avatarUrl: null, demo: true };
  }
  if (backendMode === "unavailable") redirect(routes.auth.login);

  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  // A branch enxuta ainda não tem painel administrativo separado.
  const allowed = role === "teacher" ? session.role === "teacher" || session.role === "admin" : session.role === role;
  if (!allowed) redirect(homeFor(session.role));
  return session;
}

/** Exige o papel admin (administração técnica). Os demais voltam para o início do próprio papel. */
export async function requireAdmin(): Promise<Session> {
  if (backendMode !== "supabase") redirect(routes.auth.login);
  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  if (session.role !== "admin") redirect(homeFor(session.role));
  return session;
}

/** Conta logada de qualquer papel, para alterações do próprio perfil. */
export async function requireMember(): Promise<Session> {
  if (backendMode === "demo") return requireRole("student");
  if (backendMode === "unavailable") redirect(routes.auth.login);
  const session = await getSession();
  if (!session) redirect(routes.auth.login);
  return session;
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
