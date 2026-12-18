import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminStudentDetail } from "@/features/platform/admin/student-detail";
import { requireRole } from "@/server/auth/session";
import { getAdminStudent } from "@/server/repositories/admin";
import { getStudentPhotos } from "@/server/repositories/student-photos";

export const metadata: Metadata = { title: "Cadastro do aluno · Professora" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("teacher");
  const { id } = await params;
  const student = await getAdminStudent(id);
  if (!student) notFound();
  const photos = await getStudentPhotos([id]).catch(() => ({} as Record<string, string>));
  return <AdminStudentDetail student={student} photo={photos[id]} />;
}
