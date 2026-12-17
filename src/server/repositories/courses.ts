import "server-only";
import { backendMode } from "@/config/env";
import type { AttachmentFile, CourseDetail, CourseLesson, CourseStudent, CourseSummary } from "@/domain/types";
import { createClient } from "../supabase/server";
import { COURSE_BUCKET } from "./courses.constants";
import { signPaths } from "./storage";

/**
 * Cursos. Tudo lê com o RLS do usuário logado: a professora vê tudo; o aluno recebe SÓ os
 * cursos publicados e liberados para ele (o filtro está no banco, não aqui).
 */

export { COURSE_BUCKET } from "./courses.constants";

type CourseRow = { id: string; title: string; description: string | null; status: CourseSummary["status"]; cover_path: string | null };

/** Cursos da lista. `studentId` calcula o progresso desse aluno; sem ele, `done` fica 0. */
export async function listCourses(studentId: string | null = null): Promise<CourseSummary[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();

  const [courses, modules, lessons, access, progress] = await Promise.all([
    supabase.from("courses").select("id, title, description, status, cover_path").order("created_at", { ascending: false }),
    supabase.from("course_modules").select("id, course_id"),
    supabase.from("lessons").select("id, course_id"),
    supabase.from("course_access").select("course_id"),
    studentId
      ? supabase.from("lesson_progress").select("course_id").eq("student_id", studentId)
      : Promise.resolve({ data: [] as { course_id: string }[], error: null }),
  ]);
  if (courses.error) throw new Error(`Falha ao listar cursos: ${courses.error.message}`);

  const count = (rows: { course_id: string }[] | null) => {
    const map = new Map<string, number>();
    for (const r of rows ?? []) map.set(r.course_id, (map.get(r.course_id) ?? 0) + 1);
    return map;
  };
  const moduleCount = count(modules.data);
  const lessonCount = count(lessons.data);
  const accessCount = count(access.data);
  const doneCount = count(progress.data);

  const rows = (courses.data ?? []) as CourseRow[];
  const covers = await signPaths(supabase, COURSE_BUCKET, rows.map((c) => c.cover_path ?? ""));

  return rows.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    status: c.status,
    coverUrl: c.cover_path ? (covers.get(c.cover_path) ?? null) : null,
    modules: moduleCount.get(c.id) ?? 0,
    lessons: lessonCount.get(c.id) ?? 0,
    done: doneCount.get(c.id) ?? 0,
    students: accessCount.get(c.id) ?? 0,
  }));
}

type LessonRow = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  position: number;
  video_path: string | null;
  video_name: string | null;
};
type AttachmentRow = { id: string; lesson_id: string; name: string; storage_path: string; size_bytes: number | null; mime_type: string | null };

/**
 * Um curso com módulos, aulas e anexos, tudo em ordem. `studentId` marca as aulas concluídas
 * por esse aluno. Devolve null se o curso não existe ou o usuário não pode vê-lo.
 */
export async function getCourse(courseId: string, studentId: string | null = null): Promise<CourseDetail | null> {
  if (backendMode !== "supabase") return null;
  const supabase = await createClient();

  const { data: course } = await supabase
    .from("courses")
    .select("id, title, description, status, cover_path")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return null;

  const [modules, lessons, attachments, progress] = await Promise.all([
    supabase.from("course_modules").select("id, title, position").eq("course_id", courseId).order("position").order("created_at"),
    supabase
      .from("lessons")
      .select("id, module_id, title, description, position, video_path, video_name")
      .eq("course_id", courseId)
      .order("position")
      .order("created_at"),
    supabase
      .from("attachments")
      .select("id, lesson_id, name, storage_path, size_bytes, mime_type")
      .eq("course_id", courseId)
      .order("position")
      .order("created_at"),
    studentId
      ? supabase.from("lesson_progress").select("lesson_id").eq("student_id", studentId).eq("course_id", courseId)
      : Promise.resolve({ data: [] as { lesson_id: string }[], error: null }),
  ]);

  const lessonRows = (lessons.data ?? []) as LessonRow[];
  const attachmentRows = (attachments.data ?? []) as AttachmentRow[];
  const done = new Set((progress.data ?? []).map((p) => p.lesson_id));

  const downloadNames = new Map(attachmentRows.map((a) => [a.storage_path, a.name]));
  const urls = await signPaths(
    supabase,
    COURSE_BUCKET,
    [course.cover_path ?? "", ...lessonRows.map((l) => l.video_path ?? ""), ...attachmentRows.map((a) => a.storage_path)],
    downloadNames,
  );

  const filesByLesson = new Map<string, AttachmentFile[]>();
  for (const a of attachmentRows) {
    const list = filesByLesson.get(a.lesson_id) ?? [];
    list.push({ id: a.id, name: a.name, sizeBytes: a.size_bytes, mimeType: a.mime_type, url: urls.get(a.storage_path) ?? null });
    filesByLesson.set(a.lesson_id, list);
  }

  const toLesson = (l: LessonRow): CourseLesson => ({
    id: l.id,
    moduleId: l.module_id,
    title: l.title,
    description: l.description,
    position: l.position,
    videoName: l.video_name,
    // o vídeo não leva o parâmetro de download: toca no player
    videoUrl: l.video_path ? (urls.get(l.video_path) ?? null) : null,
    attachments: filesByLesson.get(l.id) ?? [],
    done: done.has(l.id),
  });

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    status: course.status,
    coverPath: course.cover_path,
    coverUrl: course.cover_path ? (urls.get(course.cover_path) ?? null) : null,
    modules: (modules.data ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      position: m.position,
      lessons: lessonRows.filter((l) => l.module_id === m.id).map(toLesson),
    })),
  };
}

/** Todas as aulas do curso na ordem em que o aluno percorre (módulo por módulo). */
export const flattenLessons = (course: CourseDetail) => course.modules.flatMap((m) => m.lessons);

/** Alunos ativos com a marca de quem tem este curso liberado e quantas aulas já concluiu. */
export async function listCourseStudents(courseId: string): Promise<CourseStudent[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const [students, access, progress] = await Promise.all([
    supabase.from("students").select("id, full_name, profiles(avatar_path)").eq("status", "active").order("full_name"),
    supabase.from("course_access").select("student_id").eq("course_id", courseId),
    supabase.from("lesson_progress").select("student_id").eq("course_id", courseId),
  ]);
  const granted = new Set((access.data ?? []).map((a) => a.student_id as string));
  const done = new Map<string, number>();
  for (const p of progress.data ?? []) done.set(p.student_id, (done.get(p.student_id) ?? 0) + 1);
  type StudentRow = { id: string; full_name: string; profiles: { avatar_path: string | null } | { avatar_path: string | null }[] | null };
  const rows = (students.data ?? []) as StudentRow[];
  const photoPath = (student: StudentRow) => (Array.isArray(student.profiles) ? student.profiles[0] : student.profiles)?.avatar_path ?? null;
  // Um único pedido ao Storage para todas as fotos; alunos sem foto usam as iniciais.
  const photos = await signPaths(supabase, "avatars", rows.map(photoPath).filter((path): path is string => Boolean(path)));
  return rows.map((s) => ({
    id: s.id,
    name: s.full_name,
    photoUrl: photos.get(photoPath(s) ?? "") ?? null,
    hasAccess: granted.has(s.id),
    done: done.get(s.id) ?? 0,
  }));
}
