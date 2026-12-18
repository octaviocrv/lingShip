import type { Metadata } from "next";
import { StudentsAndSales } from "@/features/platform/teacher/students";
import { listStudents } from "@/server/repositories/students";
import { getStudentPhotos } from "@/server/repositories/student-photos";

export const metadata: Metadata = { title: "Alunos e vendas" };

export default async function Page() {
  const [students, photos] = await Promise.all([
    listStudents(),
    getStudentPhotos().catch(() => ({} as Record<string, string>)),
  ]);
  return <StudentsAndSales students={students} photos={photos} />;
}
