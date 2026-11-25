import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/features/platform/reader/reader";
import { requireRole } from "@/server/auth/session";
import { getReadableBook } from "@/server/repositories/reading";

export const metadata: Metadata = { title: "Leitura" };

/** Leitor imersivo: página própria, sem a moldura da plataforma, para o livro ocupar a tela toda. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("student");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const book = await getReadableBook(id, session.userId);
  if (!book) notFound();
  return <Reader book={book} />;
}
