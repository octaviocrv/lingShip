import "server-only";
import { backendMode } from "@/config/env";
import { createClient } from "../supabase/server";
import { signPaths, type Client } from "./storage";

/**
 * Fotos de perfil dos alunos (profiles.avatar_path, bucket privado `avatars`). Gera a URL assinada
 * a cada leitura, então a foto nova de um aluno aparece sempre. Só a equipe lê as de todos (RLS).
 * Regra da plataforma: onde aparece um aluno que tem foto, a foto aparece.
 */
export async function signStudentPhotos(supabase: Client, students: { id: string; profile_id: string | null }[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const profileIds = students.map((s) => s.profile_id).filter((id): id is string => Boolean(id));
  if (!profileIds.length) return out;
  const { data: profiles } = await supabase.from("profiles").select("id, avatar_path").in("id", profileIds);
  const pathOf = new Map((profiles ?? []).map((p) => [p.id as string, p.avatar_path as string | null]));
  const signed = await signPaths(supabase, "avatars", [...pathOf.values()].filter((path): path is string => Boolean(path)));
  for (const s of students) {
    const path = s.profile_id ? pathOf.get(s.profile_id) : null;
    const url = path ? signed.get(path) : undefined;
    if (url) out.set(s.id, url);
  }
  return out;
}

/** aluno -> URL assinada da foto. Sem IDs, lê a lista da equipe em paralelo com o resumo de alunos. */
export async function getStudentPhotos(ids?: string[]): Promise<Record<string, string>> {
  if (backendMode !== "supabase" || ids?.length === 0) return {};
  const supabase = await createClient();
  const query = supabase.from("students").select("id, profiles(avatar_path)");
  const { data } = await (ids ? query.in("id", ids) : query);
  type Row = { id: string; profiles: { avatar_path: string | null } | { avatar_path: string | null }[] | null };
  const pathOf = new Map<string, string>();
  for (const row of (data ?? []) as Row[]) {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    if (profile?.avatar_path) pathOf.set(row.id, profile.avatar_path);
  }
  const signed = await signPaths(supabase, "avatars", [...pathOf.values()]);
  return Object.fromEntries([...pathOf].flatMap(([id, path]) => {
    const url = signed.get(path);
    return url ? [[id, url]] : [];
  }));
}
