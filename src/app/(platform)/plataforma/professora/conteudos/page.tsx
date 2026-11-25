import type { Metadata } from "next";
import { TeacherContents } from "@/features/platform/contents/teacher-contents";

export const metadata: Metadata = { title: "Conteúdos" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tipo?: string; q?: string }> }) {
  const { tipo, q } = await searchParams;
  const filter = tipo === "material" || tipo === "atividade" ? tipo : "todos";
  return <TeacherContents filter={filter} query={q ?? ""} />;
}
