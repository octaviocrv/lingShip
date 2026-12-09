import type { Metadata } from "next";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listPendingReviews } from "@/server/repositories/contents";
import { getLessonConfig, getTeacherAgenda } from "@/server/repositories/lessons";
import { ScheduleDialog } from "@/features/platform/lessons/schedule-dialog";
import { listStudents } from "@/server/repositories/students";
import { getStudentPhotos } from "@/server/repositories/student-photos";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page({ searchParams }: { searchParams: Promise<{ agendar?: string; secao?: string }> }) {
  await requireRole("teacher");
  const [students, agenda, reviews] = await Promise.all([listStudents(), getTeacherAgenda(2, { photos: true }), listPendingReviews()]);
  const active = students.filter((student) => student.status === "active");
  const { agendar, secao } = await searchParams;
  const selected = active.find((student) => student.id === agendar);
  const config = selected ? await getLessonConfig(selected.id) : null;
  // fotos só quando o modal está aberto
  const photos = agendar ? await getStudentPhotos(active.map((student) => student.id)) : {};
  return (
    <>
      <TeacherOverview agenda={agenda} reviews={reviews} />
      {agendar && <ScheduleDialog students={active.map(({ id, fullName }) => ({ id, fullName, photo: photos[id] ?? null }))} selectedId={selected?.id} config={config} initialSection={secao === "link" ? "link" : "dates"} />}
    </>
  );
}
