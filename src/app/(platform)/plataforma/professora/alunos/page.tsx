import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pendingReviewsByStudent } from "@/server/repositories/contents";
import { StudentsAndSales, type StudentFollowUp } from "@/features/platform/teacher/students";
import { requireRole } from "@/server/auth/session";
import { listStudents } from "@/server/repositories/students";
import { getStudentTiers } from "@/server/repositories/tiers";
import { getStudentPhotos } from "@/server/repositories/student-photos";
import { timed } from "@/server/perf";
import { routes } from "@/config/routes";

export const metadata: Metadata = { title: "Alunos" };

type Selection = { aluno?: string; aba?: string; conteudo?: string; q?: string | string[]; filtro?: string | string[] };

export default async function Page({ searchParams }: { searchParams: Promise<Selection> }) {
  await requireRole("teacher");
  const selection = await searchParams;
  // Links antigos continuam válidos depois da mudança da ficha para uma página própria.
  if (selection.aluno) redirect(routes.platform.teacher.studentDetails(selection.aluno, selection.aba, selection.conteudo));
  const [students, reviews, tiers, photos] = await Promise.all([
    timed("alunos.lista", listStudents()),
    timed("alunos.pendencias", pendingReviewsByStudent()),
    timed("alunos.categorias", getStudentTiers()),
    timed("alunos.fotos", getStudentPhotos()).catch(() => ({}) as Record<string, string>),
  ]);
  // entregas sem devolutiva de cada aluno
  const followUp: Record<string, StudentFollowUp> = {};
  for (const s of students) followUp[s.id] = { pendingReviews: reviews[s.id] ?? 0 };
  return <StudentsAndSales students={students} followUp={followUp} tiers={tiers} photos={photos} initialQuery={typeof selection.q === "string" ? selection.q : ""} initialFilter={selection.filtro === "pending" || selection.filtro === "ok" ? selection.filtro : "all"} />;
}
