import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentDetailView } from "@/features/platform/teacher/student-detail";
import { requireRole } from "@/server/auth/session";
import { getStudentDetail } from "@/server/repositories/students";

export const metadata: Metadata = { title: "Ficha do aluno" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("teacher");
  const { id } = await params;
  const student = await getStudentDetail(id);
  if (!student) notFound();
  return <StudentDetailView student={student} />;
}
