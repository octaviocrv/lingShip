import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { StudentDialog } from "@/features/platform/teacher/student-dialog";
import { PedagogyPanel } from "@/features/platform/teacher/pedagogy-panel";
import { TeacherContentPage } from "@/features/platform/contents/teacher-content-page";
import { getPedagogy } from "@/server/repositories/pedagogy";
import { listContents, pendingReviewsByStudent } from "@/server/repositories/contents";
import { getLessonConfig, getTeacherAgenda } from "@/server/repositories/lessons";
import { getStudentFlashcards } from "@/server/repositories/flashcards";
import { StudentsAndSales, type StudentFollowUp } from "@/features/platform/teacher/students";
import { requireRole } from "@/server/auth/session";
import { listStudents } from "@/server/repositories/students";
import { getStudentTiers } from "@/server/repositories/tiers";
import { getStudentPhotos } from "@/server/repositories/student-photos";

export const metadata: Metadata = { title: "Alunos" };

type Selection = { aluno?: string; aba?: string; conteudo?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Selection> }) {
  await requireRole("teacher");
  const [students, selection, agenda, reviews, tiers] = await Promise.all([listStudents(), searchParams, getTeacherAgenda(60), pendingReviewsByStudent(), getStudentTiers()]);
  // próxima aula (não cancelada) de cada aluno nos próximos 60 dias + entregas sem devolutiva
  const followUp: Record<string, StudentFollowUp> = {};
  for (const s of students) followUp[s.id] = { nextLessonAt: null, pendingReviews: reviews[s.id] ?? 0 };
  for (const item of agenda.items) {
    const f = followUp[item.studentId];
    if (f && !f.nextLessonAt && item.kind !== "cancelled" && Date.parse(item.end) > agenda.now) f.nextLessonAt = item.start;
  }
  const photos = await getStudentPhotos(students.map((s) => s.id)).catch(() => ({}) as Record<string, string>);
  const student = students.find((item) => item.id === selection.aluno);
  if (selection.aluno && !student) notFound();
  return (
    <>
      <StudentsAndSales students={students} followUp={followUp} tiers={tiers} photos={photos} />
      {student && (
        <StudentDialog key={student.id} student={student} tier={tiers[student.id] ?? null} photo={photos[student.id]} nextLessonAt={followUp[student.id]?.nextLessonAt ?? null} tab={selection.aba} showTabs={!selection.conteudo}>
          <Suspense key={selection.conteudo ?? student.id} fallback={<p role="status">Carregando ficha…</p>}>
            <StudentWorkspace studentId={student.id} selection={selection} />
          </Suspense>
        </StudentDialog>
      )}
    </>
  );
}

async function StudentWorkspace({ studentId, selection }: { studentId: string; selection: Selection }) {
  if (selection.conteudo) {
    const items = await listContents(studentId);
    const item = items.find((item) => item.id === selection.conteudo);
    if (item) return <TeacherContentPage type={item.type} contentId={item.id} inStudentDialog />;
    return <p role="status">Este conteúdo não está disponível na ficha deste aluno.</p>;
  }
  const loaded = await Promise.all([getPedagogy(studentId), listContents(studentId), getLessonConfig(studentId), getStudentFlashcards(studentId)]).catch(() => null);
  if (!loaded) return <p role="alert">Não foi possível carregar a ficha. Feche o painel e tente abrir novamente.</p>;
  const [data, contents, lessons, flashcards] = loaded;
  return <PedagogyPanel key={selection.aba} studentId={studentId} data={data} contents={contents} lessons={lessons} flashcards={flashcards} />;
}
