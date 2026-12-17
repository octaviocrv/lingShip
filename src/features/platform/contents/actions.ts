"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState, ContentType } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { listAudienceStudents, type AudienceStudent } from "@/server/repositories/contents";
import { CONTENT_BUCKET, SUBMISSION_BUCKET } from "@/server/repositories/courses.constants";
import { createClient } from "@/server/supabase/server";
import { isAllowedMime, MAX_UPLOAD_BYTES, maxLabel } from "../courses/limits";
import type { PreparedUpload } from "../courses/actions";

/**
 * Ações dos Conteúdos (materiais e atividades para todos os alunos) e da entrega do aluno.
 * As da professora começam por requireRole("teacher"); as do aluno, por requireRole("student").
 * O RLS do banco confere tudo de novo.
 */

type Result = NonNullable<ActionState>;
type Fail = Extract<Result, { ok: false }>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string, fieldErrors?: Record<string, string>): Fail => ({ ok: false, message, fieldErrors });
const DEMO = fail("Modo demonstração: nada é salvo.");
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");

const id = z.uuid();
const typeSchema = z.enum(["material", "activity"]);
const T = routes.platform.teacher;
const S = routes.platform.student;

const table = (type: ContentType) => (type === "material" ? "materials" : "assignments");
const ownerColumn = (type: ContentType) => (type === "material" ? "material_id" : "assignment_id");
const editorPath = (type: ContentType, contentId: string) => T.content(type, contentId);

async function teacher() {
  const session = await requireRole("teacher");
  if (session.demo) return null;
  return { session, supabase: await createClient() };
}

function refresh(type?: ContentType, contentId?: string) {
  revalidatePath(T.home);
  revalidatePath(T.students, 'layout');
  revalidatePath(T.contents);
  if (type && contentId) revalidatePath(editorPath(type, contentId));
  revalidatePath(S.materials);
  revalidatePath(S.tasks);
  revalidatePath(S.home);
}

const fieldErrorsOf = (error: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
};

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

/* ----------------------------------------------------------------------------------------- */
/* Professora: criar, editar, publicar e excluir                                             */
/* ----------------------------------------------------------------------------------------- */

const createSchema = z.object({
  type: typeSchema,
  title: z.string().trim().min(2, "Dê um título ao conteúdo.").max(160, "Use até 160 caracteres."),
});

const audienceSchema = z.enum(["all", "selected"]);
/** Alunos escolhidos: uuids sem repetição, no máximo 500 (o banco confere de novo). */
const studentIdsSchema = z.array(z.uuid()).max(500, "Alunos demais de uma vez.").transform((list) => [...new Set(list)]);

/** Troca os destinatários no banco numa chamada só (transação). A mensagem do banco vira texto da tela. */
async function applyAudience(supabase: Awaited<ReturnType<typeof createClient>>, type: ContentType, contentId: string, audience: "all" | "selected", studentIds: string[]) {
  const { error } = await supabase.rpc("set_content_audience", { p_kind: type, p_id: contentId, p_audience: audience, p_students: studentIds });
  if (!error) return null;
  if (error.message.includes("Escolha ao menos um aluno")) return fail("Escolha ao menos um aluno.");
  if (error.message.includes("Aluno encerrado")) return fail("Aluno encerrado não pode receber conteúdo novo. Desmarque-o e tente de novo.");
  if (error.message.includes("Aluno inválido")) return fail("Algum aluno escolhido não existe mais. Atualize a página e tente de novo.");
  return fail(messages.error.saveFailed);
}

/**
 * Cria o conteúdo como rascunho e abre a tela de edição. Para quem vale: `audience` "all" (todos os
 * alunos, o padrão) ou "selected" com `studentIds`. Vindo da ficha de um aluno (`studentId`), a ficha
 * é a tela de volta.
 */
export async function createContentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const parsed = createSchema.safeParse({ type: formData.get("type") ?? "", title: formData.get("title") ?? "" });
  if (!parsed.success) return fail(messages.error.checkFields, fieldErrorsOf(parsed.error));
  const { type, title } = parsed.data;

  const fromStudent = String(formData.get("studentId") ?? "") || null;
  if (fromStudent && !id.safeParse(fromStudent).success) return INVALID;
  const audienceParsed = audienceSchema.safeParse(formData.get("audience") ?? "all");
  const idsParsed = studentIdsSchema.safeParse(formData.getAll("studentIds").map(String));
  if (!audienceParsed.success || !idsParsed.success) return INVALID;
  const audience = audienceParsed.data;
  const studentIds = idsParsed.data;
  if (audience === "selected" && studentIds.length === 0) return fail("Escolha ao menos um aluno.", { audience: "Escolha ao menos um aluno." });

  // nasce já com o público certo: "selected" sem ninguém ainda não aparece para ninguém (nunca vira "todos")
  const insert = { title, audience, created_by: ctx.session.userId };
  const query =
    type === "material"
      ? ctx.supabase.from("materials").insert({ ...insert, kind: "file" })
      : ctx.supabase.from("assignments").insert(insert);
  const { data, error } = await query.select("id").single();
  if (error || !data) return fail(messages.error.saveFailed);

  if (audience === "selected") {
    const problem = await applyAudience(ctx.supabase, type, data.id, audience, studentIds);
    if (problem) {
      // não deixa um rascunho sem destinatários pela metade
      await ctx.supabase.from(table(type)).delete().eq("id", data.id);
      return problem;
    }
  }

  refresh();
  const singleStudent = audience === "selected" && studentIds.length === 1 ? studentIds[0] : null;
  const targetStudent = fromStudent ?? singleStudent;
  redirect(targetStudent ? T.studentDetails(targetStudent, "materiais", data.id) : T.editContent(type, data.id));
}

/** Define para quem o material ou a tarefa vale (todos ou alunos escolhidos). Vale na hora, mesmo se já publicado. */
export async function setContentAudienceAction(
  type: ContentType,
  contentId: string,
  audience: "all" | "selected",
  studentIds: string[],
): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const ids = studentIdsSchema.safeParse(studentIds);
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success || !audienceSchema.safeParse(audience).success || !ids.success) return INVALID;
  if (audience === "selected" && ids.data.length === 0) return fail("Escolha ao menos um aluno.");

  const problem = await applyAudience(ctx.supabase, type, contentId, audience, ids.data);
  if (problem) return problem;
  refresh(type, contentId);
  return ok(audience === "all" ? "Agora vale para todos os alunos." : ids.data.length === 1 ? "Agora vale só para 1 aluno." : `Agora vale só para ${ids.data.length} alunos.`);
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

export async function updateContentAction(
  type: ContentType,
  contentId: string,
  input: { title: string; description: string; url?: string; dueOn?: string;sessionId?:string },
): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success) return INVALID;

  const base = {
    sessionId: z.string().optional().transform(v=>v || null).pipe(z.uuid().nullable()),
    title: z.string().trim().min(2, "Dê um título ao conteúdo.").max(160, "Use até 160 caracteres."),
    description: optional(4000),
  };
  if (type === "material") {
    const parsed = z
      .object({ ...base, url: optional(500).pipe(z.url("Esse link não parece correto (comece com https://).").nullable()) })
      .safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    const { title, description, url, sessionId } = parsed.data;
    const { error } = await ctx.supabase
      .from("materials")
      .update({ title, description, url, session_id:sessionId, kind: url ? "link" : "file" })
      .eq("id", contentId).select('id').single();
    if (error) return fail(messages.error.saveFailed);
  } else {
    const parsed = z
      .object({ ...base, dueOn: optional(10).pipe(z.iso.date("Data inválida.").nullable()) })
      .safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    const { title, description, dueOn, sessionId } = parsed.data;
    const { error } = await ctx.supabase
      .from("assignments")
      .update({ title, instruction: description, due_on: dueOn, session_id:sessionId })
      .eq("id", contentId).select('id').single();
    if (error) return fail(messages.error.saveFailed);
  }
  refresh(type, contentId);
  return ok("Conteúdo salvo.");
}

export async function setContentStatusAction(type: ContentType, contentId: string, to: "published" | "draft"): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success) return INVALID;

  if (to === "published") {
    // "alunos escolhidos" sem nenhum aluno não pode ser publicado (não chegaria a ninguém)
    const recipients = type === "material" ? "material_recipients" : "assignment_recipients";
    const { data: audienceRow } = await ctx.supabase.from(table(type)).select(`audience, ${recipients}(count)`).eq("id", contentId).maybeSingle();
    const row = audienceRow as unknown as ({ audience: string } & Record<string, { count: number }[]>) | null;
    if (row?.audience === "selected" && !(row[recipients]?.[0]?.count ?? 0)) return fail("Escolha ao menos um aluno antes de publicar.");
  }
  if (to === "published" && type === "material") {
    const [{ data: m }, { count }] = await Promise.all([
      ctx.supabase.from("materials").select("url").eq("id", contentId).maybeSingle(),
      ctx.supabase.from("attachments").select("id", { count: "exact", head: true }).eq("material_id", contentId),
    ]);
    if (!m?.url && !count) return fail("Anexe um arquivo ou informe um link antes de publicar o material.");
  }
  if(to !== 'published' && to !== 'draft') return INVALID;
  const { error } = await ctx.supabase.from(table(type)).update({ status: to }).eq("id", contentId).select('id').single();
  if (error) return fail(messages.error.saveFailed);
  refresh(type, contentId);
  return ok(to === "published" ? "Conteúdo publicado para seu público." : "Voltou para rascunho e saiu da área dos alunos.");
}

async function removeFiles(supabase: Awaited<ReturnType<typeof createClient>>, bucket: string, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length) await supabase.storage.from(bucket).remove(list);
}

export async function deleteContentAction(type: ContentType, contentId: string, confirmDeliveries = false): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success) return INVALID;
  const { supabase } = ctx;

  const [files, submissions] = await Promise.all([
    supabase.from("attachments").select("storage_path").eq(ownerColumn(type), contentId),
    type === "activity"
      ? supabase.from("submissions").select("storage_path").eq("assignment_id", contentId)
      : Promise.resolve({ data: [] as { storage_path: string | null }[] }),
  ]);
  // se o conteúdo era de um aluno só, volta para a ficha dele depois de excluir
  const recipients = type === "material" ? "material_recipients" : "assignment_recipients";
  const {data: owner} = await supabase.from(table(type)).select(`audience, ${recipients}(student_id)`).eq('id',contentId).single();
  if(!owner) return INVALID;
  const ownerRecipients = ((owner as unknown as Record<string, { student_id: string }[]>)[recipients] ?? []).map((r) => r.student_id);
  const onlyStudent = (owner as { audience: string }).audience === "selected" && ownerRecipients.length === 1 ? ownerRecipients[0] : null;
  if(type === 'activity') {
    const {count,error} = await supabase.from('submissions').select('id',{count:'exact',head:true}).eq('assignment_id',contentId);
    if(error) return fail('Não foi possível conferir as entregas.');
    if(count && confirmDeliveries !== true) return fail('Confirme a exclusão definitiva da atividade e de suas entregas.');
  }
  const { error } = await supabase.from(table(type)).delete().eq("id", contentId).select('id').single();
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(supabase, CONTENT_BUCKET, (files.data ?? []).map((f) => f.storage_path));
  await removeFiles(supabase, SUBMISSION_BUCKET, (submissions.data ?? []).map((s) => s.storage_path));
  refresh();
  redirect(onlyStudent ? T.studentDetails(onlyStudent, "materiais") : T.contents);
}

/* ----------------------------------------------------------------------------------------- */
/* Anexos (mesmo fluxo dos cursos: prepara -> navegador envia -> registra)                   */
/* ----------------------------------------------------------------------------------------- */

export async function prepareContentUploadAction(input: {
  type: ContentType;
  contentId: string;
  fileName: string;
  size: number;
  mime: string;
}): Promise<PreparedUpload> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  const { type, contentId, fileName, size, mime } = input;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success) return INVALID;
  if (!size || size > MAX_UPLOAD_BYTES) return fail(`Esse arquivo é maior que o limite de ${maxLabel}. Envie um arquivo menor.`);
  if (!isAllowedMime("content", mime)) return fail("Esse tipo de arquivo não é aceito aqui.");

  const { data: owner } = await ctx.supabase.from(table(type)).select("id").eq("id", contentId).maybeSingle();
  if (!owner) return INVALID;

  const path = `${contentId}/${randomUUID().slice(0, 8)}-${safeName(fileName)}`;
  const { data, error } = await ctx.supabase.storage.from(CONTENT_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("Não foi possível iniciar o envio agora. Tente novamente em instantes.");
  return { ok: true, path, token: data.token };
}

export async function registerContentAttachmentAction(
  type: ContentType,
  contentId: string,
  file: { path: string; name: string; size: number; mime: string },
): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success) return INVALID;
  if (!file.path.startsWith(`${contentId}/`) || file.path.includes("..")) return INVALID;

  const { error } = await ctx.supabase.from("attachments").insert({
    [ownerColumn(type)]: contentId,
    name: file.name.slice(0, 200),
    storage_path: file.path,
    size_bytes: file.size,
    mime_type: file.mime,
    created_by: ctx.session.userId,
  });
  if (error) return fail(messages.error.saveFailed);
  refresh(type, contentId);
  return ok("Arquivo anexado.");
}

export async function removeContentAttachmentAction(type: ContentType, contentId: string, attachmentId: string): Promise<Result> {
  const ctx = await teacher();
  if (!ctx) return DEMO;
  if (!typeSchema.safeParse(type).success || !id.safeParse(contentId).success || !id.safeParse(attachmentId).success) return INVALID;

  const { data: current } = await ctx.supabase
    .from("attachments")
    .select("storage_path")
    .eq("id", attachmentId)
    .eq(ownerColumn(type), contentId)
    .maybeSingle();
  const { error } = await ctx.supabase.from("attachments").delete().eq("id", attachmentId).eq(ownerColumn(type), contentId);
  if (error) return fail(messages.error.saveFailed);
  await removeFiles(ctx.supabase, CONTENT_BUCKET, [current?.storage_path]);
  refresh(type, contentId);
  return ok("Arquivo removido.");
}

/* ----------------------------------------------------------------------------------------- */
/* Aluno: entrega da atividade                                                               */
/* ----------------------------------------------------------------------------------------- */

export async function prepareSubmissionUploadAction(input: {
  assignmentId: string;
  fileName: string;
  size: number;
  mime: string;
}): Promise<PreparedUpload> {
  const session = await requireRole("student");
  if (session.demo || !session.studentId) return DEMO;
  const { assignmentId, fileName, size, mime } = input;
  if (!id.safeParse(assignmentId).success) return INVALID;
  if (!size || size > MAX_UPLOAD_BYTES) return fail(`Esse arquivo é maior que o limite de ${maxLabel}. Envie um arquivo menor.`);
  if (!isAllowedMime("submission", mime)) return fail("Esse tipo de arquivo não é aceito. Use áudio, PDF, Word, texto ou imagem.");

  const supabase = await createClient();
  // o RLS só devolve a atividade se ela está publicada e é do aluno (ou de todos)
  const { data: assignment } = await supabase.from("assignments").select("id").eq("id", assignmentId).maybeSingle();
  if (!assignment) return INVALID;

  const path = `${session.studentId}/${assignmentId}/${randomUUID().slice(0, 8)}-${safeName(fileName)}`;
  const { data, error } = await supabase.storage.from(SUBMISSION_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("Não foi possível iniciar o envio agora. Tente novamente em instantes.");
  return { ok: true, path, token: data.token };
}

/** Grava (ou atualiza) a entrega: texto e/ou arquivo. `file: null` mantém o arquivo atual; `removeFile` o tira. */
export async function saveSubmissionAction(
  assignmentId: string,
  input: { body: string; file: { path: string; name: string } | null; removeFile?: boolean },
): Promise<Result> {
  const session = await requireRole("student");
  if (session.demo || !session.studentId) return DEMO;
  if (!id.safeParse(assignmentId).success) return INVALID;
  const studentId = session.studentId;

  const body = input.body.trim().slice(0, 10000) || null;
  if (input.file && !(input.file.path.startsWith(`${studentId}/${assignmentId}/`) && !input.file.path.includes(".."))) return INVALID;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("submissions")
    .select("id, storage_path")
    .eq("assignment_id", assignmentId)
    .eq("student_id", studentId)
    .maybeSingle();

  const keepsFile = !input.removeFile && !input.file && Boolean(current?.storage_path);
  if (!body && !input.file && !keepsFile) return fail("Escreva sua resposta ou anexe um arquivo para entregar.");

  const patch = {
    body,
    ...(input.file ? { storage_path: input.file.path, file_name: input.file.name.slice(0, 200) } : {}),
    ...(input.removeFile && !input.file ? { storage_path: null, file_name: null } : {}),
  };

  if (current) {
    const { error } = await supabase.from("submissions").update({ ...patch, submitted_at: new Date().toISOString() }).eq("id", current.id).select('id').single();
    if (error) return fail(messages.error.saveFailed);
    if (current.storage_path && (input.file || input.removeFile) && current.storage_path !== input.file?.path) {
      await removeFiles(supabase, SUBMISSION_BUCKET, [current.storage_path]);
    }
  } else {
    const { error } = await supabase.from("submissions").insert({ assignment_id: assignmentId, student_id: studentId, ...patch });
    if (error) return fail(messages.error.saveFailed);
  }

  revalidatePath(S.task(assignmentId));
  revalidatePath(S.tasks);
  revalidatePath(T.content("activity", assignmentId));
  revalidatePath(T.home);
  return ok(current ? "Entrega atualizada." : "Entrega enviada. A Vanessa vai receber.");
}

/** Devolutiva pedagógica de uma entrega, sem alterar o texto do aluno. */
export async function reviewSubmissionAction(submissionId:string,feedback:string):Promise<Result> {
  const ctx = await teacher();
  if(!ctx) return DEMO;
  if(!id.safeParse(submissionId).success || !z.string().max(10000).safeParse(feedback).success) return INVALID;
  const {data,error} = await ctx.supabase.from('submissions').update({feedback:feedback || null,status:feedback?'reviewed':'sent',reviewed_at:feedback?new Date().toISOString():null}).eq('id',submissionId).select('assignment_id').single();
  if(error || !data) return fail('Não foi possível salvar a devolutiva.');
  refresh('activity',data.assignment_id);
  revalidatePath(S.task(data.assignment_id));
  return ok('Devolutiva salva para o aluno.');
}

/** Alunos que podem ser escolhidos como destinatários (carregados só quando a professora abre o seletor). */
export async function listAudienceStudentsAction(): Promise<AudienceStudent[]> {
  const ctx = await teacher();
  if (!ctx) return [];
  return listAudienceStudents();
}
