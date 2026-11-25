import "server-only";
import { backendMode } from "@/config/env";
import type { Milestone, Production, StudentMedia, StudyReference } from "@/domain/types";
import { localDate } from "@/lib/lessons";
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

/** Atividade visível ao aluno, com o estado da entrega dele (sem conteúdo nem arquivos). */
export type JourneyActivity = {
  id: string;
  title: string;
  /** aaaa-mm-dd */
  dueOn: string | null;
  /** aaaa-mm-dd (data de publicação/cadastro, Brasília) */
  createdOn: string;
  /** aaaa-mm-dd da entrega, ou null se ainda não entregou */
  submittedOn: string | null;
  /** a professora deixou retorno (texto) ou marcou como corrigida */
  reviewed: boolean;
};

/** Aula de curso concluída (o registro só guarda a data em que o aluno marcou como concluída). */
export type JourneyCourseLesson = { courseId: string; completedOn: string };

/** Curso liberado para o aluno, com total de aulas e quantas ele concluiu. */
export type JourneyCourse = { id: string; title: string; lessons: number; done: number };

/**
 * O percurso do próprio aluno: só o que a professora publicou + o que ele mesmo registrou.
 * Tudo vem com o RLS do aluno logado (nenhuma chave secreta aqui).
 */
export type Journey = {
  firstName: string;
  goal: string | null;
  /** foco atual registrado pela professora no perfil pedagógico */
  focus: string | null;
  startedOn: string | null;
  /** encontros do mais antigo para o mais recente */
  sessions: JourneySession[];
  /** todas as produções, da mais recente para a mais antiga */
  productions: Production[];
  references: StudyReference[];
  media: StudentMedia[];
  milestones: Milestone[];
  lastSessionOn: string | null;
  activities: JourneyActivity[];
  courseLessons: JourneyCourseLesson[];
  courses: JourneyCourse[];
};

const SIGNED_URL_SECONDS = 60 * 60;

export async function getMyJourney(studentId: string | null): Promise<Journey | null> {
  if (backendMode !== "supabase" || !studentId) return null;

  const supabase = await createClient();
  const [student, sessions, productions, references, media, milestones, assignments, submissions, progress, courses, lessons] = await Promise.all([
    supabase.from("students").select("display_name, goal, current_focus, started_on").eq("id", studentId).maybeSingle(),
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
    // RLS: só atividades publicadas (as de todos e as dele) e só as entregas dele
    supabase.from("assignments").select("id, title, due_on, created_at").order("created_at"),
    supabase.from("submissions").select("assignment_id, submitted_at, reviewed_at, feedback").eq("student_id", studentId),
    supabase.from("lesson_progress").select("course_id, completed_at").eq("student_id", studentId),
    // RLS: só cursos publicados e liberados para ele (e as aulas deles)
    supabase.from("courses").select("id, title").order("created_at"),
    supabase.from("lessons").select("id, course_id"),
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

  const submissionBy = new Map((submissions.data ?? []).map((r) => [r.assignment_id as string, r]));
  const activities: JourneyActivity[] = (assignments.data ?? []).map((a) => {
    const sub = submissionBy.get(a.id);
    return {
      id: a.id,
      title: a.title,
      dueOn: a.due_on,
      createdOn: localDate(a.created_at),
      submittedOn: sub ? localDate(sub.submitted_at) : null,
      reviewed: Boolean(sub && (sub.reviewed_at || (sub.feedback && String(sub.feedback).trim()))),
    };
  });

  const progressRows = progress.data ?? [];
  const lessonsPerCourse = new Map<string, number>();
  for (const l of lessons.data ?? []) lessonsPerCourse.set(l.course_id, (lessonsPerCourse.get(l.course_id) ?? 0) + 1);
  const coursesList: JourneyCourse[] = (courses.data ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    lessons: lessonsPerCourse.get(c.id) ?? 0,
    done: progressRows.filter((p) => p.course_id === c.id).length,
  }));

  return {
    firstName: student.data.display_name,
    goal: student.data.goal,
    focus: student.data.current_focus ?? null,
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
    activities,
    courseLessons: progressRows.map((p) => ({ courseId: p.course_id, completedOn: localDate(p.completed_at) })),
    courses: coursesList.filter((c) => c.lessons > 0),
  };
}
