/**
 * Regras de upload dos cursos, compartilhadas entre o navegador (que confere antes de enviar)
 * e o servidor (que confere de novo, porque o navegador não é confiável).
 *
 * O limite acompanha o bucket `course-files` (supabase/migrations/…_cursos.sql): 50 MB é o teto
 * do plano gratuito do Supabase. Ao assinar o plano Pro, aumente o limite do bucket E este valor.
 */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** cover/video/attachment: cursos · content: anexos de materiais e atividades · submission: entrega do aluno */
export type UploadKind = "cover" | "video" | "attachment" | "content" | "submission";

export const ACCEPT: Record<UploadKind, string> = {
  cover: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/webm,video/quicktime",
  attachment: ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.mp3,.m4a,.wav,image/jpeg,image/png,image/webp",
  content: ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.mp3,.m4a,.wav,video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp",
  submission: ".pdf,.doc,.docx,.txt,.mp3,.m4a,.wav,.webm,.ogg,image/jpeg,image/png,image/webp",
};

const MIME_BY_KIND: Record<UploadKind, RegExp> = {
  cover: /^image\/(jpeg|png|webp)$/,
  video: /^video\/(mp4|webm|quicktime)$/,
  content:
    /^(video\/(mp4|webm|quicktime)|image\/(jpeg|png|webp)|audio\/(mpeg|mp4|wav|x-m4a)|application\/(pdf|msword|zip|vnd\.ms-(powerpoint|excel)|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|presentationml\.presentation|spreadsheetml\.sheet))|text\/plain)$/,
  submission:
    /^(image\/(jpeg|png|webp)|audio\/(mpeg|mp4|wav|x-m4a|webm|ogg)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain)$/,
  attachment:
    /^(image\/(jpeg|png|webp)|audio\/(mpeg|mp4|wav|x-m4a)|application\/(pdf|msword|zip|vnd\.ms-(powerpoint|excel)|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|presentationml\.presentation|spreadsheetml\.sheet))|text\/plain)$/,
};

export const isAllowedMime = (kind: UploadKind, mime: string) => MIME_BY_KIND[kind].test(mime);

export const maxLabel = `${MAX_UPLOAD_BYTES / 1024 / 1024} MB`;

/** "1,4 MB", "320 KB" */
export function fileSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}
