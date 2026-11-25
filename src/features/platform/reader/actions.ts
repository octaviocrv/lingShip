"use server";

import { z } from "zod";
import { requireRole } from "@/server/auth/session";
import { saveReadingProgress } from "@/server/repositories/reading";

const schema = z
  .object({
    attachmentId: z.uuid(),
    page: z.number().int().min(1).max(100000),
    total: z.number().int().min(1).max(100000),
    bookmarks: z.array(z.number().int().min(1).max(100000)).max(200),
  })
  .refine((v) => v.page <= v.total, { path: ["page"] });

/** Salva a última página lida e os marcadores. Devolve só se deu certo: o leitor tenta de novo na próxima página. */
export async function saveReadingStateAction(input: z.input<typeof schema>): Promise<boolean> {
  const session = await requireRole("student");
  if (session.demo) return false;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return false;
  const { attachmentId, page, total, bookmarks } = parsed.data;
  return saveReadingProgress(session.userId, attachmentId, { page, total, bookmarks: [...new Set(bookmarks)].sort((a, b) => a - b) });
}
