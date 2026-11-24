import "server-only";
import { backendMode } from "@/config/env";
import type { Milestone, Production, StudentMedia, StudyReference } from "@/domain/types";
import { createClient } from "../supabase/server";
import { PRODUCTION_COLUMNS, toProduction, type ProductionRow } from "./students";

/** Um encontro do aluno, com o que foi produzido e fotografado nele. */
export type JourneySession = {
  id: string;
  heldOn: string;
  title: string | null;
  summary: string | null;
  productions: Production[];
  media: StudentMedia[];
};

/**
 * O percurso do próprio aluno: só o que a professora publicou + o que ele mesmo registrou.
 * Tudo vem com o RLS do aluno logado (nenhuma chave secreta aqui).
 */
export type Journey = {
  firstName: string;
  goal: string | null;
  startedOn: string | null;
  /** encontros do mais antigo para o mais recente */
  sessions: JourneySession[];
  /** todas as produções, da mais recente para a mais antiga */
  productions: Production[];
  references: StudyReference[];
  media: StudentMedia[];
  milestones: Milestone[];
  lastSessionOn: string | null;
};

const SIGNED_URL_SECONDS = 60 * 60;

export async function getMyJourney(studentId: string | null): Promise<Journey | null> {
  if (backendMode !== "supabase" || !studentId) return null;

  const supabase = await createClient();
  const [student, sessions, productions, references, media, milestones] = await Promise.all([
    supabase.from("students").select("display_name, goal, started_on").eq("id", studentId).maybeSingle(),
    supabase.from("sessions").select("id, held_on, title, summary").eq("student_id", studentId).order("held_on"),
    supabase
      .from("productions")
      .select(PRODUCTION_COLUMNS)
      .eq("student_id", studentId)
      .order("occurred_on", { ascending: false, nullsFirst: false })
      .order("position")
      .order("created_at", { ascending: false }),
    supabase.from("study_references").select("id, kind, title, creator, note").eq("student_id", studentId).order("created_at"),
    supabase
      .from("student_media")
      .select("id, session_id, production_id, reference_id, storage_path, caption, width, height, position")
      .eq("student_id", studentId)
      .order("position"),
    supabase
      .from("learning_milestones")
      .select("id, occurred_on, title, body, quote, production_id, media_id")
      .eq("student_id", studentId)
      .order("occurred_on"),
  ]);

  if (!student.data) return null;

  const sessionDate = new Map((sessions.data ?? []).map((s) => [s.id as string, s.held_on as string]));

  // URLs assinadas e temporárias (o bucket é privado; o Storage confere o dono pela política)
  const mediaRows = media.data ?? [];
  const signed = mediaRows.length
    ? await supabase.storage.from("student-media").createSignedUrls(
        mediaRows.map((m) => m.storage_path as string),
        SIGNED_URL_SECONDS,
      )
    : { data: [] as { path: string | null; signedUrl: string }[] };
  const urlByPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));

  const mediaList: StudentMedia[] = mediaRows
    .map((m) => ({
      id: m.id,
      sessionId: m.session_id,
      productionId: m.production_id,
      referenceId: m.reference_id,
      url: urlByPath.get(m.storage_path) ?? null,
      caption: m.caption,
      width: m.width,
      height: m.height,
      date: m.session_id ? (sessionDate.get(m.session_id) ?? null) : null,
    }))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  const productionList = ((productions.data ?? []) as ProductionRow[]).map(toProduction);

  const sessionList: JourneySession[] = (sessions.data ?? []).map((s) => ({
    id: s.id,
    heldOn: s.held_on,
    title: s.title,
    summary: s.summary,
    productions: productionList.filter((p) => p.sessionId === s.id).sort((a, b) => a.position - b.position),
    media: mediaList.filter((m) => m.sessionId === s.id),
  }));

  return {
    firstName: student.data.display_name,
    goal: student.data.goal,
    startedOn: student.data.started_on ?? sessionList[0]?.heldOn ?? null,
    sessions: sessionList,
    productions: productionList,
    references: (references.data ?? []) as StudyReference[],
    media: mediaList,
    milestones: (milestones.data ?? []).map((m) => ({
      id: m.id,
      occurredOn: m.occurred_on,
      title: m.title,
      body: m.body,
      quote: m.quote,
      productionId: m.production_id,
      mediaId: m.media_id,
    })),
    lastSessionOn: sessionList.at(-1)?.heldOn ?? null,
  };
}
