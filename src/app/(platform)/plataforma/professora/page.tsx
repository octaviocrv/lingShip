import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listStudents } from "@/server/repositories/students";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page() {
  await requireRole("teacher");
  if (isDemo) return <TeacherOverview />;
  const students = await listStudents();
  return <TeacherOverview live={{ activeStudents: students.filter((s) => s.status === "active").length }} />;
}
