"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { COURSE_BUCKET } from "@/server/repositories/courses.constants";
import { createClient } from "@/server/supabase/server";
import { isAllowedMime, MAX_UPLOAD_BYTES, maxLabel, type UploadKind } from "./limits";

/**
 * Ações dos cursos (Server Actions). As da professora começam por requireRole("teacher"); as do
 * aluno, por requireRole("student"). O RLS do banco confere tudo de novo: se uma ação for
 * chamada por quem não pode, o banco recusa mesmo assim.
 */

type Result = NonNullable<ActionState>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string, fieldErrors?: Record<string, string>): Extract<Result, { ok: false }> => ({ ok: false, message, fieldErrors });

const id = z.uuid();
const teacherPaths = routes.platform.teacher;
const studentPaths = routes.platform.student;

async function teacher() {
  const session = await requireRole("teacher");
  if (session.demo) return null;
  return { session, supabase: await createClient() };
}
const DEMO = fail("Modo demonstração: nada é salvo.");
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");

function refresh(courseId?: string) {
  revalidatePath(teacherPaths.courses);
  if (courseId) {
    revalidatePath(teacherPaths.course(courseId));
    revalidatePath(studentPaths.course(courseId), "layout");
  }
  revalidatePath(studentPaths.courses);
}

/** Apaga arquivos do Storage (melhor esforço: se algum falhar, a linha do banco já não aponta para ele). */
async function removeFiles(supabase: Awaited<ReturnType<typeof createClient>>, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length) await supabase.storage.from(COURSE_BUCKET).remove(list);
}

/* ----------------------------------------------------------------------------------------- */
/* Curso                                                                                     */
/* ----------------------------------------------------------------------------------------- */

const courseSchema = z.object({
  title: z.string().trim().min(2, "Dê um título ao curso.").max(140, "Use até 140 caracteres."),
  description: z
    .string()
    .trim()
    .max(2000, "Use até 2000 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

const fieldErrorsOf = (error: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
};

/** Cria o curso como rascunho e abre a tela de montagem. */
export async function createCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const parsed = courseSchema.safeParse({ title: formData.get("title") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) return fail(messages.error.checkFields, fieldErrorsOf(parsed.error));

  const { data, error } = await ctx.supabase
    .from("courses")
    .insert({ ...parsed.data, created_by: ctx.session.userId })
    .select("id")
    .single();
  if (error || !data) return fail(messages.error.saveFailed);

  refresh();
  redirect(teacherPaths.course(data.id));
}

export async function updateCourseAction(courseId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success) return INVALID;
  const parsed = courseSchema.safeParse({ title: formData.get("title") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) return fail(messages.error.checkFields, fieldErrorsOf(parsed.error));

  const { error } = await ctx.supabase.from("courses").update(parsed.data).eq("id", courseId);
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Dados do curso salvos.");
}

export async function setCourseStatusAction(courseId: string, to: "published" | "draft"): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success) return INVALID;

  if (to === "published") {
    const { count } = await ctx.supabase.from("lessons").select("id", { count: "exact", head: true }).eq("course_id", courseId);
    if (!count) return fail("Adicione ao menos uma aula antes de publicar o curso.");
  }
  const { error } = await ctx.supabase.from("courses").update({ status: to }).eq("id", courseId);
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok(to === "published" ? "Curso publicado. Os alunos liberados já podem estudar." : "Curso voltou para rascunho e saiu da área dos alunos.");
}

/** Exclui o curso e tudo dentro dele (módulos, aulas, anexos, liberações, progresso e arquivos). */
export async function deleteCourseAction(courseId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success) return INVALID;
  const { supabase } = ctx;

  const [course, lessons, attachments] = await Promise.all([
    supabase.from("courses").select("cover_path").eq("id", courseId).maybeSingle(),
    supabase.from("lessons").select("video_path").eq("course_id", courseId),
    supabase.from("attachments").select("storage_path").eq("course_id", courseId),
  ]);
  const { error } = await supabase.from("courses").delete().eq("id", courseId);
  if (error) return fail(messages.error.saveFailed);

  await removeFiles(supabase, [
    course.data?.cover_path,
    ...(lessons.data ?? []).map((l) => l.video_path),
    ...(attachments.data ?? []).map((a) => a.storage_path),
  ]);
  refresh();
  redirect(teacherPaths.courses);
}

/* ----------------------------------------------------------------------------------------- */
/* Módulos e aulas                                                                           */
/* ----------------------------------------------------------------------------------------- */

const nameSchema = z.string().trim().min(1, "Informe um nome.").max(140, "Use até 140 caracteres.");

export async function addModuleAction(courseId: string, title: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const name = nameSchema.safeParse(title);
  if (!id.safeParse(courseId).success) return INVALID;
  if (!name.success) return fail(name.error.issues[0].message);

  const { data: last } = await ctx.supabase
    .from("course_modules")
    .select("position")
    .eq("course_id", courseId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase
    .from("course_modules")
    .insert({ course_id: courseId, title: name.data, position: (last?.position ?? -1) + 1 });
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Módulo criado.");
}

export async function renameModuleAction(courseId: string, moduleId: string, title: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const name = nameSchema.safeParse(title);
  if (!id.safeParse(courseId).success || !id.safeParse(moduleId).success) return INVALID;
  if (!name.success) return fail(name.error.issues[0].message);
  const { error } = await ctx.supabase.from("course_modules").update({ title: name.data }).eq("id", moduleId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Módulo renomeado.");
}

export async function deleteModuleAction(courseId: string, moduleId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(moduleId).success) return INVALID;
  const { supabase } = ctx;

  const { data: lessons } = await supabase.from("lessons").select("id, video_path").eq("module_id", moduleId).eq("course_id", courseId);
  const lessonIds = (lessons ?? []).map((l) => l.id);
  const { data: files } = lessonIds.length
    ? await supabase.from("attachments").select("storage_path").in("lesson_id", lessonIds)
    : { data: [] as { storage_path: string }[] };

  const { error } = await supabase.from("course_modules").delete().eq("id", moduleId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(supabase, [...(lessons ?? []).map((l) => l.video_path), ...(files ?? []).map((f) => f.storage_path)]);
  refresh(courseId);
  return ok("Módulo excluído, com as aulas dele.");
}

/** Reordena apenas os itens cuja posição mudou, dentro do mesmo curso ou módulo. */
async function reorder(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "course_modules" | "lessons",
  scope: { column: "course_id" | "module_id"; value: string },
  itemId: string,
  toIndex: number,
): Promise<"ok" | "invalid" | "error"> {
  const { data: rows, error } = await supabase.from(table).select("id, position").eq(scope.column, scope.value).order("position").order("created_at");
  if (error || !rows) return "error";
  const from = rows.findIndex((r) => r.id === itemId);
  if (from < 0 || toIndex < 0 || toIndex >= rows.length) return "invalid";
  if (from === toIndex) return "ok";
  const next = [...rows];
  const [item] = next.splice(from, 1);
  next.splice(toIndex, 0, item);
  const results = await Promise.all(
    next.map((r, index) => (r.position === index ? null : supabase.from(table).update({ position: index }).eq("id", r.id))),
  );
  return results.every((r) => !r?.error) ? "ok" : "error";
}

export async function reorderModuleAction(courseId: string, moduleId: string, toIndex: number): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(moduleId).success || !Number.isSafeInteger(toIndex)) return INVALID;
  const result = await reorder(ctx.supabase, "course_modules", { column: "course_id", value: courseId }, moduleId, toIndex);
  if (result === "invalid") return INVALID;
  if (result === "error") return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Ordem atualizada.");
}

export async function addLessonAction(courseId: string, moduleId: string, title: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const name = nameSchema.safeParse(title);
  if (!id.safeParse(courseId).success || !id.safeParse(moduleId).success) return INVALID;
  if (!name.success) return fail(name.error.issues[0].message);

  const { data: last } = await ctx.supabase
    .from("lessons")
    .select("position")
    .eq("module_id", moduleId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase
    .from("lessons")
    .insert({ course_id: courseId, module_id: moduleId, title: name.data, position: (last?.position ?? -1) + 1 });
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Aula criada.");
}

export async function updateLessonAction(courseId: string, lessonId: string, input: { title: string; description: string }): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success) return INVALID;
  const parsed = z
    .object({
      title: nameSchema,
      description: z
        .string()
        .trim()
        .max(4000, "Use até 4000 caracteres.")
        .transform((v) => (v === "" ? null : v)),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const { error } = await ctx.supabase.from("lessons").update(parsed.data).eq("id", lessonId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Aula salva.");
}

export async function deleteLessonAction(courseId: string, lessonId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success) return INVALID;
  const { supabase } = ctx;

  const [lesson, files] = await Promise.all([
    supabase.from("lessons").select("video_path").eq("id", lessonId).eq("course_id", courseId).maybeSingle(),
    supabase.from("attachments").select("storage_path").eq("lesson_id", lessonId),
  ]);
  const { error } = await supabase.from("lessons").delete().eq("id", lessonId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(supabase, [lesson.data?.video_path, ...(files.data ?? []).map((f) => f.storage_path)]);
  refresh(courseId);
  return ok("Aula excluída.");
}

/** Move uma aula diretamente para a posição escolhida pelo arraste. */
export async function reorderLessonAction(courseId: string, moduleId: string, lessonId: string, toIndex: number): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (![courseId, moduleId, lessonId].every((v) => id.safeParse(v).success) || !Number.isSafeInteger(toIndex)) return INVALID;
  const result = await reorder(ctx.supabase, "lessons", { column: "module_id", value: moduleId }, lessonId, toIndex);
  if (result === "invalid") return INVALID;
  if (result === "error") return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Ordem atualizada.");
}

/* ----------------------------------------------------------------------------------------- */
/* Arquivos: capa, vídeo e anexos                                                            */
/*  1) prepareUploadAction confere tudo e devolve uma URL assinada de envio;                 */
/*  2) o navegador envia o arquivo direto ao Storage (não passa pelo Next);                  */
/*  3) a ação de "registrar" grava no banco e apaga o arquivo antigo, se houver.             */
/* ----------------------------------------------------------------------------------------- */

const safeName = (name: string) => {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return `${base || "arquivo"}${ext ? `.${ext}` : ""}`;
};

export type PreparedUpload = { ok: true; path: string; token: string } | { ok: false; message: string };

export async function prepareUploadAction(input: {
  courseId: string;
  lessonId?: string;
  kind: UploadKind;
  fileName: string;
  size: number;
  mime: string;
}): Promise<PreparedUpload> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const { courseId, lessonId, kind, fileName, size, mime } = input;
  if (!id.safeParse(courseId).success || (lessonId !== undefined && !id.safeParse(lessonId).success)) return INVALID;
  if (kind !== "cover" && !lessonId) return INVALID;
  if (!size || size > MAX_UPLOAD_BYTES) {
    return fail(`Esse arquivo é maior que o limite de ${maxLabel}. Comprima o vídeo ou envie um arquivo menor.`);
  }
  if (!isAllowedMime(kind, mime)) return fail("Esse tipo de arquivo não é aceito aqui.");

  // o curso (e a aula) precisam existir: impede gravar arquivo solto no Storage
  const { data: course } = await ctx.supabase.from("courses").select("id").eq("id", courseId).maybeSingle();
  if (!course) return INVALID;
  if (lessonId) {
    const { data: lesson } = await ctx.supabase.from("lessons").select("id").eq("id", lessonId).eq("course_id", courseId).maybeSingle();
    if (!lesson) return INVALID;
  }

  const folder = kind === "cover" ? `${courseId}/capa` : `${courseId}/${lessonId}/${kind === "video" ? "video" : "anexos"}`;
  const path = `${folder}/${randomUUID().slice(0, 8)}-${safeName(fileName)}`;
  const { data, error } = await ctx.supabase.storage.from(COURSE_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("Não foi possível iniciar o envio agora. Tente novamente em instantes.");
  return { ok: true, path, token: data.token };
}

/** O caminho precisa estar dentro da pasta do curso (e da aula): ninguém registra arquivo de outro lugar. */
const pathBelongs = (path: string, courseId: string, lessonId?: string) =>
  path.startsWith(lessonId ? `${courseId}/${lessonId}/` : `${courseId}/`) && !path.includes("..");

export async function registerCoverAction(courseId: string, path: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !pathBelongs(path, courseId)) return INVALID;
  const { data: current } = await ctx.supabase.from("courses").select("cover_path").eq("id", courseId).maybeSingle();
  const { error } = await ctx.supabase.from("courses").update({ cover_path: path }).eq("id", courseId);
  if (error) return fail(messages.error.saveFailed);
  if (current?.cover_path && current.cover_path !== path) await removeFiles(ctx.supabase, [current.cover_path]);
  refresh(courseId);
  return ok("Capa atualizada.");
}

export async function removeCoverAction(courseId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success) return INVALID;
  const { data: current } = await ctx.supabase.from("courses").select("cover_path").eq("id", courseId).maybeSingle();
  const { error } = await ctx.supabase.from("courses").update({ cover_path: null }).eq("id", courseId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(ctx.supabase, [current?.cover_path]);
  refresh(courseId);
  return ok("Capa removida.");
}

export async function registerVideoAction(courseId: string, lessonId: string, path: string, name: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success || !pathBelongs(path, courseId, lessonId)) return INVALID;
  const { data: current } = await ctx.supabase.from("lessons").select("video_path").eq("id", lessonId).eq("course_id", courseId).maybeSingle();
  const { error } = await ctx.supabase
    .from("lessons")
    .update({ video_path: path, video_name: name.slice(0, 200) })
    .eq("id", lessonId)
    .eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  if (current?.video_path && current.video_path !== path) await removeFiles(ctx.supabase, [current.video_path]);
  refresh(courseId);
  return ok("Vídeo enviado.");
}

export async function removeVideoAction(courseId: string, lessonId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success) return INVALID;
  const { data: current } = await ctx.supabase.from("lessons").select("video_path").eq("id", lessonId).eq("course_id", courseId).maybeSingle();
  const { error } = await ctx.supabase.from("lessons").update({ video_path: null, video_name: null }).eq("id", lessonId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(ctx.supabase, [current?.video_path]);
  refresh(courseId);
  return ok("Vídeo removido.");
}

export async function registerAttachmentAction(
  courseId: string,
  lessonId: string,
  file: { path: string; name: string; size: number; mime: string },
): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success || !pathBelongs(file.path, courseId, lessonId)) return INVALID;
  const { error } = await ctx.supabase.from("attachments").insert({
    course_id: courseId,
    lesson_id: lessonId,
    name: file.name.slice(0, 200),
    storage_path: file.path,
    size_bytes: file.size,
    mime_type: file.mime,
    created_by: ctx.session.userId,
  });
  if (error) return fail(messages.error.saveFailed);
  refresh(courseId);
  return ok("Material anexado.");
}

export async function removeAttachmentAction(courseId: string, attachmentId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(attachmentId).success) return INVALID;
  const { data: current } = await ctx.supabase.from("attachments").select("storage_path").eq("id", attachmentId).eq("course_id", courseId).maybeSingle();
  const { error } = await ctx.supabase.from("attachments").delete().eq("id", attachmentId).eq("course_id", courseId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(ctx.supabase, [current?.storage_path]);
  refresh(courseId);
  return ok("Material removido.");
}

/* ----------------------------------------------------------------------------------------- */
/* Liberação por aluno                                                                       */
/* ----------------------------------------------------------------------------------------- */

export async function setCourseAccessAction(courseId: string, studentId: string, on: boolean): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(studentId).success) return INVALID;

  if (on) {
    const { error } = await ctx.supabase
      .from("course_access")
      .insert({ course_id: courseId, student_id: studentId, granted_by: ctx.session.userId });
    if (error && error.code !== "23505") return fail(messages.error.saveFailed); // 23505: já estava liberado
  } else {
    const { error } = await ctx.supabase.from("course_access").delete().eq("course_id", courseId).eq("student_id", studentId);
    if (error) return fail(messages.error.saveFailed);
  }
  refresh(courseId);
  return ok(on ? "Acesso liberado." : "Acesso removido.");
}

/* ----------------------------------------------------------------------------------------- */
/* Aluno: concluir aula                                                                      */
/* ----------------------------------------------------------------------------------------- */

export async function setLessonDoneAction(courseId: string, lessonId: string, done: boolean): Promise<Result> {
  const session = await requireRole("student");
  if (session.demo || !session.studentId) return DEMO;
  if (!id.safeParse(courseId).success || !id.safeParse(lessonId).success) return INVALID;

  const supabase = await createClient();
  if (done) {
    const { error } = await supabase
      .from("lesson_progress")
      .insert({ student_id: session.studentId, lesson_id: lessonId, course_id: courseId });
    if (error && error.code !== "23505") return fail(messages.error.saveFailed);
  } else {
    const { error } = await supabase.from("lesson_progress").delete().eq("student_id", session.studentId).eq("lesson_id", lessonId);
    if (error) return fail(messages.error.saveFailed);
  }
  revalidatePath(studentPaths.course(courseId), "layout");
  revalidatePath(studentPaths.courses);
  revalidatePath(teacherPaths.course(courseId));
  return ok(done ? "Aula concluída." : "Aula desmarcada.");
}
