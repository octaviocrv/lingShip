import type { Metadata } from "next";
import { AdminStudentsView } from "@/features/platform/admin/students";
import { requireRole } from "@/server/auth/session";
import { listAdminStudents } from "@/server/repositories/admin";
import { getStudentTiers } from "@/server/repositories/tiers";
import { getStudentPhotos } from "@/server/repositories/student-photos";

export const metadata: Metadata = { title: "Cadastros e acessos · Professora" };

export default async function Page() {
  await requireRole("teacher");
  const [students, tiers] = await Promise.all([listAdminStudents(), getStudentTiers()]);
  const photos = await getStudentPhotos(students.map((student) => student.id));
  return <AdminStudentsView students={students} tiers={tiers} photos={photos} />;
}
