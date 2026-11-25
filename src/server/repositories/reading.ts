import "server-only";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { createClient } from "../supabase/server";
import { CONTENT_BUCKET } from "./courses.constants";
import { signPaths } from "./storage";

/**
 * Leitor de livros. Lê o anexo com o RLS do usuário logado (só enxerga o que está publicado e é
 * dele) e guarda a última página e os marcadores em `reading_progress`, um registro por pessoa.
 */

export type ReadableBook = {
  id: string;
  title: string;
  /** URL assinada, sem o parâmetro de download: o leitor não oferece baixar */
  url: string;
  /** para onde o botão "Voltar" leva (a biblioteca de materiais ou a tarefa de origem) */
  backHref: string;
  backLabel: string;
  lastPage: number;
  bookmarks: number[];
};

export async function getReadableBook(attachmentId: string, userId: string): Promise<ReadableBook | null> {
  if (backendMode !== "supabase") return null;
  const supabase = await createClient();
  const { data: file } = await supabase
    .from("attachments")
    .select("id, name, storage_path, mime_type, material_id, assignment_id")
    .eq("id", attachmentId)
    .maybeSingle();
  if (!file || file.mime_type !== "application/pdf") return null;

  const [urls, progress] = await Promise.all([
    signPaths(supabase, CONTENT_BUCKET, [file.storage_path]),
    supabase.from("reading_progress").select("last_page, bookmarks").eq("user_id", userId).eq("attachment_id", attachmentId).maybeSingle(),
  ]);
  const url = urls.get(file.storage_path);
  if (!url) return null;

  const fromTask = !file.material_id && file.assignment_id;
  return {
    id: file.id,
    title: file.name.replace(/\.pdf$/i, ""),
    url,
    backHref: fromTask ? routes.platform.student.task(file.assignment_id as string) : routes.platform.student.materials,
    backLabel: fromTask ? "Tarefa" : "Materiais",
    lastPage: progress.data?.last_page ?? 1,
    bookmarks: progress.data?.bookmarks ?? [],
  };
}

export async function saveReadingProgress(
  userId: string,
  attachmentId: string,
  state: { page: number; total: number; bookmarks: number[] },
): Promise<boolean> {
  if (backendMode !== "supabase") return false;
  const supabase = await createClient();
  const { error } = await supabase.from("reading_progress").upsert(
    {
      user_id: userId,
      attachment_id: attachmentId,
      last_page: state.page,
      total_pages: state.total,
      bookmarks: state.bookmarks,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,attachment_id" },
  );
  return !error;
}
