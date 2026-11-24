import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminStudentDetail } from "@/features/platform/admin/student-detail";
import { requireAdmin } from "@/server/auth/session";
import { getAdminStudent } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Aluno · Administração" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const student = await getAdminStudent(id);
  if (!student) notFound();
  return <AdminStudentDetail student={student} />;
}
