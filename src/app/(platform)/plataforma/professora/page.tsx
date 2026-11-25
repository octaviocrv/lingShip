import type { Metadata } from "next";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listPendingReviews } from "@/server/repositories/contents";
import { getLessonConfig, getTeacherAgenda } from "@/server/repositories/lessons";
import { ScheduleDialog } from "@/features/platform/lessons/schedule-dialog";
import { listStudents } from "@/server/repositories/students";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page({ searchParams }: { searchParams: Promise<{ agendar?: string; secao?: string }> }) {
  await requireRole("teacher");
  const [students, agenda, reviews] = await Promise.all([listStudents(), getTeacherAgenda(7), listPendingReviews()]);
  const active = students.filter((student) => student.status === "active");
  const { agendar, secao } = await searchParams;
  const selected = active.find((student) => student.id === agendar);
  const config = selected ? await getLessonConfig(selected.id) : null;
  return (
    <>
      <TeacherOverview agenda={agenda} reviews={reviews} live={{ activeStudents: active.length, totalStudents: students.length, pendingPublication: students.reduce((total, student) => total + student.drafts, 0) }} />
      {agendar && <ScheduleDialog students={active.map(({ id, fullName }) => ({ id, fullName }))} selectedId={selected?.id} config={config} initialSection={secao === "link" ? "link" : "dates"} />}
    </>
  );
}
