import "server-only";
import { backendMode } from "@/config/env";
import type { AttachmentFile, ContentAudience, ContentItem, ContentType, DeliveryRow, Submission } from "@/domain/types";
import { createClient } from "../supabase/server";
import { CONTENT_BUCKET, SUBMISSION_BUCKET } from "./courses.constants";
import { signPaths, type Client } from "./storage";

/**
 * Conteúdos (materiais e atividades para todos os alunos). Lê com o RLS do usuário logado:
 * a professora vê tudo; o aluno só o que está publicado (e, nas atividades, a própria entrega).
 *
 * `audience` diz para quem vale: 'all' (todos os alunos) ou 'selected' (só os alunos das tabelas
 * material_recipients / assignment_recipients). Quem lê não filtra por aluno: o RLS já devolve ao
 * aluno só o que é dele. A lista de destinatários é embutida na MESMA consulta (sem uma consulta por
 * item) e só a professora a recebe.
 */

type Row = {
  audience?: ContentAudience;
  material_recipients?: { student_id: string }[];
  assignment_recipients?: { student_id: string }[];
  /** contagem de entregas, embutida pela consulta da professora */
  submissions?: { count: number }[];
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

const MATERIAL_COLUMNS = "id, audience, session_id, title, description, url, status, created_at, updated_at";
const ACTIVITY_COLUMNS = "id, audience, session_id, title, instruction, due_on, status, created_at, updated_at";
// visão da professora: + destinatários (e, nas atividades, a contagem de entregas) na mesma consulta
const MATERIAL_TEACHER_COLUMNS = `${MATERIAL_COLUMNS}, material_recipients(student_id)`;
const ACTIVITY_TEACHER_COLUMNS = `${ACTIVITY_COLUMNS}, assignment_recipients(student_id), submissions(count)`;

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
  const recipientIds = (r.material_recipients ?? r.assignment_recipients ?? []).map((x) => x.student_id);
  const audience = r.audience ?? "all";
  return {
    audience,
    recipientIds,
    studentId: audience === "selected" && recipientIds.length === 1 ? recipientIds[0] : null,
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
    deliveries: deliveries || (r.submissions?.[0]?.count ?? 0),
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

/**
 * Materiais e atividades da professora, do mais novo ao mais antigo.
 * Sem `studentId`: tudo. Com `studentId` (ficha do aluno): o que esse aluno recebe, ou seja, o que
 * é só dele, o de grupos em que ele está e o de todos. São 3 consultas pequenas e em paralelo
 * (duas pelo índice de destinatários do aluno, depois a lista), sem varrer as tabelas inteiras.
 */
export async function listContents(studentId: string | null = null): Promise<ContentItem[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();

  let materialFilter: string | null = null;
  let activityFilter: string | null = null;
  if (studentId) {
    const [mine, minea] = await Promise.all([
      supabase.from("material_recipients").select("material_id").eq("student_id", studentId),
      supabase.from("assignment_recipients").select("assignment_id").eq("student_id", studentId),
    ]);
    const orAll = (ids: string[]) => (ids.length ? `audience.eq.all,id.in.(${ids.join(",")})` : "audience.eq.all");
    materialFilter = orAll((mine.data ?? []).map((r) => r.material_id));
    activityFilter = orAll((minea.data ?? []).map((r) => r.assignment_id));
  }

  const materialsQuery = supabase.from("materials").select(MATERIAL_TEACHER_COLUMNS);
  const activitiesQuery = supabase.from("assignments").select(ACTIVITY_TEACHER_COLUMNS);
  const [materials, activities] = await Promise.all([
    materialFilter ? materialsQuery.or(materialFilter) : materialsQuery,
    activityFilter ? activitiesQuery.or(activityFilter) : activitiesQuery,
  ]);
  if (materials.error) throw new Error(`Não foi possível listar materiais: ${materials.error.message}`);
  if (activities.error) throw new Error(`Não foi possível listar tarefas: ${activities.error.message}`);

  const [matFiles, actFiles] = await Promise.all([
    attachmentsFor(supabase, "material", (materials.data ?? []).map((m) => m.id)),
    attachmentsFor(supabase, "activity", (activities.data ?? []).map((a) => a.id)),
  ]);

  return [
    ...((materials.data ?? []) as unknown as Row[]).map((m) => toItem("material", m, matFiles.get(m.id) ?? [])),
    ...((activities.data ?? []) as unknown as Row[]).map((a) => toItem("activity", a, actFiles.get(a.id) ?? [])),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Um conteúdo (null se não existe ou o usuário não pode vê-lo). `studentId` traz a entrega desse aluno. */
export async function getContent(type: ContentType, id: string, studentId: string | null = null): Promise<ContentItem | null> {
  if (backendMode !== "supabase") return null;
  const supabase = await createClient();

  if (type === "material") {
    // a professora recebe também os destinatários; o aluno (studentId) lê só o que o RLS libera
    const { data, error } = await supabase.from("materials").select(studentId ? MATERIAL_COLUMNS : MATERIAL_TEACHER_COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error(`Não foi possível abrir o material: ${error.message}`);
    if (!data) return null;
    const files = await attachmentsFor(supabase, "material", [id]);
    return toItem("material", data as unknown as Row, files.get(id) ?? []);
  }

  const { data, error } = await supabase.from("assignments").select(studentId ? ACTIVITY_COLUMNS : ACTIVITY_TEACHER_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Não foi possível abrir a tarefa: ${error.message}`);
  if (!data) return null;
  const [files, mine, count] = await Promise.all([
    attachmentsFor(supabase, "activity", [id]),
    submissionsOf(supabase, studentId, [id]),
    studentId ? Promise.resolve({ count: 0 }) : supabase.from("submissions").select("id", { count: "exact", head: true }).eq("assignment_id", id),
  ]);
  return toItem("activity", data as unknown as Row, files.get(id) ?? [], count.count ?? 0, mine.get(id) ?? null);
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

/** Alunos que a professora pode escolher como destinatários (consulta leve: só nome e situação). */
export type AudienceStudent = { id: string; name: string; status: "active" | "paused" | "ended"; photoUrl: string | null };

export async function listAudienceStudents(): Promise<AudienceStudent[]> {
  if (backendMode !== "supabase") return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("id, full_name, status, profiles(avatar_path)").order("full_name");
  if (error) throw error;
  type Row = { id: string; full_name: string; status: AudienceStudent["status"]; profiles: { avatar_path: string | null } | { avatar_path: string | null }[] | null };
  const rows = (data ?? []) as Row[];
  const photoPath = (row: Row) => (Array.isArray(row.profiles) ? row.profiles[0] : row.profiles)?.avatar_path ?? null;
  const photos = await signPaths(supabase, "avatars", rows.map(photoPath).filter((path): path is string => Boolean(path)));
  return rows.map((s) => ({
    id: s.id,
    name: s.full_name,
    status: s.status,
    photoUrl: photos.get(photoPath(s) ?? "") ?? null,
  }));
}
