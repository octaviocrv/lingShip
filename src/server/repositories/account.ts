import "server-only";
import type { Session } from "@/domain/types";
import { createClient } from "../supabase/server";

/** Consentimento registrado (LGPD), como o aluno vê. */
export type MyConsent = { id: string; purpose: string; grantedBy: string; grantedAt: string; revokedAt: string | null };

/** Dados da conta do aluno logado (Configurações). Tudo lido com o RLS dele. */
export type MyAccount = {
  fullName: string;
  email: string;
  avatarUrl: string | null;
  /** dados do cadastro feito pela professora (só leitura para o aluno) */
  enrollment: { displayName: string; phone: string | null; goal: string | null; startedOn: string | null; isMinor: boolean } | null;
  consents: MyConsent[];
};

export async function getMyAccount(session: Session): Promise<MyAccount> {
  const supabase = await createClient();
  const [student, consents] = await Promise.all([
    session.studentId
      ? supabase.from("students").select("display_name, phone, goal, started_on, is_minor").eq("id", session.studentId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    session.studentId
      ? supabase.from("consents").select("id, purpose, granted_by, granted_at, revoked_at").eq("student_id", session.studentId).order("granted_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (student.error) throw student.error;
  if (consents.error) throw consents.error;

  const s = student.data;
  return {
    fullName: session.fullName,
    email: session.email,
    avatarUrl: session.avatarUrl ?? null,
    enrollment: s ? { displayName: s.display_name, phone: s.phone, goal: s.goal, startedOn: s.started_on, isMinor: s.is_minor } : null,
    consents: (consents.data ?? []).map((c) => ({ id: c.id, purpose: c.purpose, grantedBy: c.granted_by, grantedAt: c.granted_at, revokedAt: c.revoked_at })),
  };
}

/**
 * Cópia dos dados do próprio aluno (direito de acesso da LGPD). Só o que o RLS já deixa ele ver:
 * cadastro, encontros e produções publicados, atividades e entregas dele, cursos liberados,
 * referências, momentos e consentimentos. Observações privadas da professora não entram (o RLS
 * não as entrega ao aluno). Fotos e arquivos vão como nome/caminho, não como arquivo.
 */
export async function exportMyData(session: Session) {
  const supabase = await createClient();
  const sid = session.studentId;
  if (!sid) return { conta: { nome: session.fullName, email: session.email }, cadastro: null };

  const pick = async (table: string, columns: string, filter: (q: ReturnType<ReturnType<typeof supabase.from>["select"]>) => unknown = (q) => q.eq("student_id", sid)) => {
    const { data, error } = await (filter(supabase.from(table).select(columns)) as PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>);
    return error ? { erro: "não foi possível ler esta parte agora" } : (data ?? []);
  };

  const [cadastro, encontros, producoes, referencias, momentos, fotos, entregas, progresso, consentimentos] = await Promise.all([
    pick("students", "full_name, display_name, email, phone, goal, occupation, started_on, status, created_at", (q) => q.eq("id", sid)),
    pick("sessions", "held_on, title, objective, summary, created_at"),
    pick("productions", "kind, title, content, occurred_on, created_at"),
    pick("study_references", "kind, title, creator, note"),
    pick("learning_milestones", "occurred_on, title, body, quote"),
    pick("student_media", "caption, storage_path, created_at"),
    pick("submissions", "assignment_id, body, file_name, status, submitted_at, feedback, reviewed_at"),
    pick("lesson_progress", "lesson_id, completed_at"),
    pick("consents", "purpose, granted_by, granted_at, revoked_at"),
  ]);

  return {
    geradoEm: new Date().toISOString(),
    aviso: "Cópia dos seus dados na LingShip. Observações privadas da professora não fazem parte desta cópia.",
    conta: { nome: session.fullName, email: session.email },
    cadastro: Array.isArray(cadastro) ? (cadastro[0] ?? null) : cadastro,
    encontros,
    producoes,
    referencias,
    momentos,
    fotos,
    entregas,
    progressoNosCursos: progresso,
    consentimentos,
  };
}
