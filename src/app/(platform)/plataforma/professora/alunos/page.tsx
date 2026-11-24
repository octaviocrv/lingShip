import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { StudentsAndSales } from "@/features/platform/teacher/students";
import { requireRole } from "@/server/auth/session";
import { listStudents } from "@/server/repositories/students";

export const metadata: Metadata = { title: "Alunos" };

export default async function Page() {
  await requireRole("teacher");
  const students = await listStudents();
  return <StudentsAndSales students={students} demo={isDemo} />;
}
