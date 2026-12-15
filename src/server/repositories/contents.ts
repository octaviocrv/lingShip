import "server-only";
import { backendMode } from "@/config/env";
import type { AttachmentFile, ContentItem, ContentType, DeliveryRow, Submission } from "@/domain/types";
import { createClient } from "../supabase/server";
import { CONTENT_BUCKET, SUBMISSION_BUCKET } from "./courses.constants";
import { signPaths, type Client } from "./storage";

/**
 * Conteúdos (materiais e atividades para todos os alunos). Lê com o RLS do usuário logado:
 * a professora vê tudo; o aluno só o que está publicado (e, nas atividades, a própria entrega).
 *
 * `student_id` nulo = conteúdo de TODOS os alunos. A professora só gerencia esses; materiais e
 * tarefas pessoais de um aluno (cadastrados por outras telas) continuam valendo para o aluno.
 */

type Row = {
  student_id?: string | null;
  session_id?: string | null;
  id: string;
  title: string;
  description?: string | null;
  instruction?: string | null;
  url?: string | null;
  due_on?: string | null;
  status: ContentItem["status"];
  created_at: string;
  updated_at: string;
};
type AttachmentRow = {
  id: string;
  material_id: string | null;
  assignment_id: string | null;
  name: string;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
};
type SubmissionRow = {
  feedback?: string | null;
  id: string;
  assignment_id: string;
  student_id: string;
  body: string | null;
  storage_path: string | null;
  file_name: string | null;
  submitted_at: string;
};

const MATERIAL_COLUMNS = "id, student_id, session_id, title, description, url, status, created_at, updated_at";
const ACTIVITY_COLUMNS = "id, student_id, session_id, title, instruction, due_on, status, created_at, updated_at";

async function attachmentsFor(supabase: Client, type: ContentType, ids: string[]) {
  const byOwner = new Map<string, AttachmentFile[]>();
  if (!ids.length) return byOwner;
  const column = type === "material" ? "material_id" : "assignment_id";
  const { data } = await supabase
    .from("attachments")
    .select("id, material_id, assignment_id, name, storage_path, size_bytes, mime_type")
    .in(column, ids)
    .order("position")
    .order("created_at");
  const rows = (data ?? []) as AttachmentRow[];
  const urls = await signPaths(
    supabase,
    CONTENT_BUCKET,
    rows.map((a) => a.storage_path),
    new Map(rows.map((a) => [a.storage_path, a.name])),
  );
  for (const a of rows) {
    const owner = (type === "material" ? a.material_id : a.assignment_id) as string;
    const list = byOwner.get(owner) ?? [];
    list.push({ id: a.id, name: a.name, sizeBytes: a.size_bytes, mimeType: a.mime_type, url: urls.get(a.storage_path) ?? null });
    byOwner.set(owner, list);
  }
  return byOwner;
}

function toItem(type: ContentType, r: Row, attachments: AttachmentFile[], deliveries = 0, submission: Submission | null = null): ContentItem {
  return {
    studentId: r.student_id ?? null,
    sessionId: r.session_id ?? null,
    type,
    id: r.id,
    title: r.title,
    description: (type === "material" ? r.description : r.instruction) ?? null,
    url: r.url ?? null,
    dueOn: r.due_on ?? null,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? r.created_at,
    attachments,
    deliveries,
    submission,
  };
}

async function submissionsOf(supabase: Client, studentId: string | null, assignmentIds: string[]) {
  const map = new Map<string, Submission>();
  if (!studentId || !assignmentIds.length) return map;
  const { data } = await supabase
    .from("submissions")
    .select("id, assignment_id, student_id, body, storage_path, file_name, submitted_at, feedback")
    .eq("student_id", studentId)
    .in("assignment_id", assignmentIds);
  const rows = (data ?? []) as SubmissionRow[];
  const urls = await signPaths(supabase, SUBMISSION_BUCKET, rows.map((r) => r.storage_path ?? ""));
  for (const r of rows) {
    map.set(r.assignment_id, {
      feedback:r.feedback,
      id: r.id,
      body: r.body,
      fileName: r.file_name,
      fileUrl: r.storage_path ? (urls.get(r.storage_path) ?? null) : null,
      submittedAt: r.submitted_at,
    });
  }
  return map;
}

/** Tudo o que a professora gerencia: materiais e atividades de todos os alunos, do mais novo ao mais antigo. */
export async function listContents(studentId: string | null = null): Promise<ContentItem[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const [materials, activities, deliveries] = await Promise.all([
    studentId ? supabase.from("materials").select(MATERIAL_COLUMNS).eq('student_id',studentId) : supabase.from("materials").select(MATERIAL_COLUMNS).is("student_id", null),
    studentId ? supabase.from("assignments").select(ACTIVITY_COLUMNS).eq('student_id',studentId) : supabase.from("assignments").select(ACTIVITY_COLUMNS).is("student_id", null),
    supabase.from("submissions").select("assignment_id"),
  ]);
  const delivered = new Map<string, number>();
  for (const d of deliveries.data ?? []) delivered.set(d.assignment_id, (delivered.get(d.assignment_id) ?? 0) + 1);

  const [matFiles, actFiles] = await Promise.all([
    attachmentsFor(supabase, "material", (materials.data ?? []).map((m) => m.id)),
    attachmentsFor(supabase, "activity", (activities.data ?? []).map((a) => a.id)),
  ]);

  return [
    ...(materials.data ?? []).map((m) => toItem("material", m as Row, matFiles.get(m.id) ?? [])),
    ...(activities.data ?? []).map((a) => toItem("activity", a as Row, actFiles.get(a.id) ?? [], delivered.get(a.id) ?? 0)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Um conteúdo (null se não existe ou o usuário não pode vê-lo). `studentId` traz a entrega desse aluno. */
export async function getContent(type: ContentType, id: string, studentId: string | null = null): Promise<ContentItem | null> {
  if (backendMode !== "supabase") return null;
  const supabase = await createClient();

  if (type === "material") {
    const { data } = await supabase.from("materials").select(MATERIAL_COLUMNS).eq("id", id).maybeSingle();
    if (!data) return null;
    const files = await attachmentsFor(supabase, "material", [id]);
    return toItem("material", data as Row, files.get(id) ?? []);
  }

  const { data } = await supabase.from("assignments").select(ACTIVITY_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return null;
  const [files, mine, count] = await Promise.all([
    attachmentsFor(supabase, "activity", [id]),
    submissionsOf(supabase, studentId, [id]),
    studentId ? Promise.resolve({ count: 0 }) : supabase.from("submissions").select("id", { count: "exact", head: true }).eq("assignment_id", id),
  ]);
  return toItem("activity", data as Row, files.get(id) ?? [], count.count ?? 0, mine.get(id) ?? null);
}

/** Entregas de uma atividade, para a professora. */
export async function listDeliveries(assignmentId: string): Promise<DeliveryRow[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("submissions")
    .select("id, assignment_id, student_id, body, storage_path, file_name, submitted_at, feedback, students(full_name)")
    .eq("assignment_id", assignmentId)
    .order("submitted_at", { ascending: false });
  const rows = (data ?? []) as unknown as (SubmissionRow & { students: { full_name: string } | null })[];
  const urls = await signPaths(
    supabase,
    SUBMISSION_BUCKET,
    rows.map((r) => r.storage_path ?? ""),
    new Map(rows.filter((r) => r.storage_path && r.file_name).map((r) => [r.storage_path as string, r.file_name as string])),
  );
  return rows.map((r) => ({
    feedback:r.feedback,
    id: r.id,
    body: r.body,
    fileName: r.file_name,
    fileUrl: r.storage_path ? (urls.get(r.storage_path) ?? null) : null,
    submittedAt: r.submitted_at,
    studentId: r.student_id,
    studentName: r.students?.full_name ?? "Aluno",
  }));
}

/** Entrega que ainda espera a devolutiva da professora (visão geral). */
export type PendingReview = { id: string; assignmentId: string; assignmentTitle: string; studentName: string; submittedAt: string };

/** Entregas sem devolutiva, das mais antigas para as mais novas (RLS: só a professora vê todas). */
export async function listPendingReviews(limit = 8): Promise<{ total: number; items: PendingReview[] }> {
  if (backendMode !== "supabase") return { total: 0, items: [] };
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("submissions")
    .select("id, assignment_id, submitted_at, assignments(title), students(full_name)", { count: "exact" })
    .eq("status", "sent")
    .order("submitted_at", { ascending: true })
    .limit(limit);
  if (error) return { total: 0, items: [] };
  const rows = (data ?? []) as unknown as { id: string; assignment_id: string; submitted_at: string; assignments: { title: string } | null; students: { full_name: string } | null }[];
  return {
    total: count ?? rows.length,
    items: rows.map((r) => ({
      id: r.id,
      assignmentId: r.assignment_id,
      assignmentTitle: r.assignments?.title ?? "Atividade",
      studentName: r.students?.full_name ?? "Aluno",
      submittedAt: r.submitted_at,
    })),
  };
}

/** Quantas entregas sem devolutiva cada aluno tem (lista de alunos da professora). */
export async function pendingReviewsByStudent(): Promise<Record<string, number>> {
  if (backendMode !== "supabase") return {};
  const supabase = await createClient();
  const { data, error } = await supabase.from("submissions").select("student_id").eq("status", "sent").limit(5000);
  if (error) return {};
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { student_id: string }[]) out[r.student_id] = (out[r.student_id] ?? 0) + 1;
  return out;
}

/** Materiais visíveis ao aluno (biblioteca geral + os pessoais dele), só publicados (RLS). */
export async function listMyMaterials(): Promise<ContentItem[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select(MATERIAL_COLUMNS).order("created_at", { ascending: false });
  const files = await attachmentsFor(supabase, "material", (data ?? []).map((m) => m.id));
  return (data ?? []).map((m) => toItem("material", m as Row, files.get(m.id) ?? []));
}

/** Atividades do aluno com a entrega dele (RLS: só publicadas, as de todos e as dele). */
export async function listMyActivities(studentId: string | null): Promise<ContentItem[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const { data } = await supabase.from("assignments").select(ACTIVITY_COLUMNS).order("created_at", { ascending: false });
  const ids = (data ?? []).map((a) => a.id);
  const [files, mine] = await Promise.all([attachmentsFor(supabase, "activity", ids), submissionsOf(supabase, studentId, ids)]);
  return (data ?? []).map((a) => toItem("activity", a as Row, files.get(a.id) ?? [], 0, mine.get(a.id) ?? null));
}
