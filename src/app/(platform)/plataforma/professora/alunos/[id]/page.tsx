import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PedagogyPanel } from "@/features/platform/teacher/pedagogy-panel";
import { StudentPage } from "@/features/platform/teacher/student-page";
import { TeacherContentPage } from "@/features/platform/contents/teacher-content-page";
import { requireRole } from "@/server/auth/session";
import { getStudentSummary } from "@/server/repositories/students";
import { getStudentTiers } from "@/server/repositories/tiers";
import { getStudentPhotos } from "@/server/repositories/student-photos";
import { getPedagogy } from "@/server/repositories/pedagogy";
import { listContents } from "@/server/repositories/contents";
import { getLessonConfig } from "@/server/repositories/lessons";
import { getStudentFlashcards } from "@/server/repositories/flashcards";
import { timed } from "@/server/perf";

export const metadata: Metadata = { title: "Ficha do aluno" };

type Selection = { aba?: string; conteudo?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Selection> }) {
  await requireRole("teacher");
  const [{ id }, selection] = await Promise.all([params, searchParams]);
  const [student, tiers, photos] = await Promise.all([
    timed("ficha.resumo", getStudentSummary(id)),
    timed("ficha.categorias", getStudentTiers()),
    timed("ficha.foto", getStudentPhotos([id])).catch(() => ({} as Record<string, string>)),
  ]);
  if (!student) notFound();

  return (
    <StudentPage student={student} tier={tiers[id] ?? null} photo={photos[id]} tab={selection.aba} contentOpen={Boolean(selection.conteudo)}>
      <Suspense key={selection.conteudo ?? id} fallback={<p role="status">Carregando ficha…</p>}>
        <StudentWorkspace studentId={id} selection={selection} />
      </Suspense>
    </StudentPage>
  );
}

async function StudentWorkspace({ studentId, selection }: { studentId: string; selection: Selection }) {
  if (selection.conteudo) {
    const items = await listContents(studentId);
    const item = items.find((content) => content.id === selection.conteudo);
    if (item) return <TeacherContentPage type={item.type} contentId={item.id} inStudentDialog fromStudentId={studentId} />;
    return <p role="status">Este conteúdo não está disponível na ficha deste aluno.</p>;
  }
  const loaded = await Promise.all([
    timed("ficha.pedagogia", getPedagogy(studentId)),
    timed("ficha.conteudos", listContents(studentId)),
    timed("ficha.aulas", getLessonConfig(studentId)),
    timed("ficha.flashcards", getStudentFlashcards(studentId)),
  ]).catch(() => null);
  if (!loaded) return <p role="alert">Não foi possível carregar a ficha. Atualize a página e tente novamente.</p>;
  const [data, contents, lessons, flashcards] = loaded;
  return <PedagogyPanel studentId={studentId} data={data} contents={contents} lessons={lessons} flashcards={flashcards} />;
}
