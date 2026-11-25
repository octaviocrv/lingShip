import type { Metadata } from "next";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listPendingReviews } from "@/server/repositories/contents";
import { getTeacherAgenda } from "@/server/repositories/lessons";
import { listStudents } from "@/server/repositories/students";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page() {
  await requireRole("teacher");
  const [students, agenda, reviews] = await Promise.all([listStudents(), getTeacherAgenda(7), listPendingReviews()]);
  return <TeacherOverview agenda={agenda} reviews={reviews} live={{ activeStudents: students.filter((s) => s.status === "active").length, totalStudents: students.length, pendingPublication: students.reduce((total, student) => total + student.drafts, 0) }} />;
}
