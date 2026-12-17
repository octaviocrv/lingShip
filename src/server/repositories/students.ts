import "server-only";
import { backendMode } from "@/config/env";
import { students as demoStudents } from "@/features/platform/content/teacher";
import type { Production, PublishStatus, SessionLog, StudentDetail, StudentSummary } from "@/domain/types";
import { createClient } from "../supabase/server";

/**
 * Alunos (visão da professora). Em modo "supabase" lê do banco COM o RLS do usuário logado;
 * em "demo" devolve os alunos fictícios. As telas não sabem de onde os dados vêm.
 */

type OverviewRow = {
  id: string;
  full_name: string;
  display_name: string;
  email: string | null;
  status: StudentSummary["status"];
  is_minor: boolean;
  has_account: boolean;
  sessions: number;
  productions: number;
  drafts: number;
  last_session_on: string | null;
};

const toSummary = (r: OverviewRow): StudentSummary => ({
  id: r.id,
  fullName: r.full_name,
  displayName: r.display_name,
  email: r.email,
  status: r.status,
  isMinor: r.is_minor,
  hasAccount: r.has_account,
  sessions: r.sessions,
  productions: r.productions,
  drafts: r.drafts,
  lastSessionOn: r.last_session_on,
});

export async function listStudents(): Promise<StudentSummary[]> {
  if (backendMode === "demo") {
    return demoStudents.map((s, index) => ({
      id: `demo-${index}`,
      fullName: s.name,
      displayName: s.name.split(" ")[0],
      email: s.email,
      status: s.status === "ativo" ? "active" : "paused",
      isMinor: false,
      hasAccount: true,
      sessions: 0,
      productions: s.productions,
      drafts: 0,
      lastSessionOn: null,
    }));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("student_overview").select("*").order("full_name");
  if (error) throw new Error(`Falha ao listar alunos: ${error.message}`);
  return (data as OverviewRow[]).map(toSummary);
}

/** Resumo de um aluno para o cabeçalho da ficha, sem carregar a lista inteira. */
export async function getStudentSummary(id: string): Promise<StudentSummary | null> {
  if (backendMode === "demo") return (await listStudents()).find((student) => student.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_overview").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Falha ao carregar aluno: ${error.message}`);
  return data ? toSummary(data as OverviewRow) : null;
}

export type ProductionRow = {
  id: string;
  session_id: string | null;
  kind: Production["kind"];
  title: string | null;
  content: string;
  occurred_on: string | null;
  status: PublishStatus;
  source: Production["source"];
  revision_of?: string | null;
  revision_note?: string | null;
  tags?: string[] | null;
  reference_id?: string | null;
  position?: number | null;
};

/** colunas lidas de `productions` (as mesmas nos dois painéis) */
export const PRODUCTION_COLUMNS =
  "id, session_id, kind, title, content, occurred_on, status, source, revision_of, revision_note, tags, reference_id, position";

export const toProduction = (r: ProductionRow): Production => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  content: r.content,
  occurredOn: r.occurred_on,
  status: r.status,
  source: r.source,
  sessionId: r.session_id,
  revisionOf: r.revision_of ?? null,
  revisionNote: r.revision_note ?? null,
  tags: r.tags ?? [],
  referenceId: r.reference_id ?? null,
  position: r.position ?? 0,
});

/** Ficha completa do aluno para a professora. `null` se não existir (ou no modo demo). */
export async function getStudentDetail(id: string): Promise<StudentDetail | null> {
  if (backendMode !== "supabase") return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const supabase = await createClient();
  const [overview, student, notes, sessions, productions] = await Promise.all([
    supabase.from("student_overview").select("*").eq("id", id).maybeSingle(),
    supabase.from("students").select("goal, occupation, phone").eq("id", id).maybeSingle(),
    supabase.from("teacher_notes").select("id, topic, body, created_at").eq("student_id", id).order("created_at"),
    supabase.from("sessions").select("id, held_on, title, summary, status").eq("student_id", id).order("held_on", { ascending: false }),
    supabase
      .from("productions")
      .select(PRODUCTION_COLUMNS)
      .eq("student_id", id)
      .order("occurred_on", { ascending: false, nullsFirst: false })
      .order("created_at"),
  ]);

  if (overview.error) throw new Error(`Falha ao carregar o aluno: ${overview.error.message}`);
  if (!overview.data) return null;

  const rows = (productions.data ?? []) as ProductionRow[];
  const bySession = new Map<string, Production[]>();
  const loose: Production[] = [];
  for (const row of rows) {
    if (row.session_id) bySession.set(row.session_id, [...(bySession.get(row.session_id) ?? []), toProduction(row)]);
    else loose.push(toProduction(row));
  }

  const timeline: SessionLog[] = (sessions.data ?? []).map((s) => ({
    id: s.id,
    heldOn: s.held_on,
    title: s.title,
    summary: s.summary,
    status: s.status,
    productions: bySession.get(s.id) ?? [],
  }));

  return {
    ...toSummary(overview.data as OverviewRow),
    goal: student.data?.goal ?? null,
    occupation: student.data?.occupation ?? null,
    phone: student.data?.phone ?? null,
    notes: (notes.data ?? []).map((n) => ({ id: n.id, topic: n.topic, body: n.body, createdAt: n.created_at })),
    timeline,
    loose,
  };
}
