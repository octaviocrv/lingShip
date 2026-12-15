import type { Metadata } from "next";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listPendingReviews } from "@/server/repositories/contents";
import { getLessonConfig, getTeacherAgenda } from "@/server/repositories/lessons";
import { ScheduleDialog } from "@/features/platform/lessons/schedule-dialog";
import { listStudents } from "@/server/repositories/students";
import { timed } from "@/server/perf";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page({ searchParams }: { searchParams: Promise<{ agendar?: string; secao?: string }> }) {
  await timed("sessão", requireRole("teacher"));
  const { agendar, secao } = await searchParams;
  // tudo em paralelo: a configuração do aluno do modal não espera a lista de alunos
  const [students, agenda, reviews, config] = await Promise.all([
    timed("alunos", listStudents()),
    timed("agenda", getTeacherAgenda(2, { photos: true })),
    timed("entregas", listPendingReviews()),
    agendar ? timed("modal.config", getLessonConfig(agendar)) : null,
  ]);
  const active = students.filter((student) => student.status === "active");
  const selected = active.find((student) => student.id === agendar);
  // as fotos já vieram na leitura da agenda (mesmos alunos ativos)
  const photos = agenda.photos;
  return (
    <>
      <TeacherOverview agenda={agenda} reviews={reviews} />
      {agendar && <ScheduleDialog students={active.map(({ id, fullName }) => ({ id, fullName, photo: photos[id] ?? null }))} selectedId={selected?.id} config={selected ? config : null} initialSection={secao === "link" ? "link" : "dates"} />}
    </>
  );
}
