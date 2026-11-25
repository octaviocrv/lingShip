import type { Metadata } from "next";
import { AdminStudentsView } from "@/features/platform/admin/students";
import { requireAdmin } from "@/server/auth/session";
import { listAdminStudents } from "@/server/repositories/admin";
import { getStudentTiers } from "@/server/repositories/tiers";

export const metadata: Metadata = { title: "Cadastros e acessos · Administração" };

export default async function Page() {
  await requireAdmin();
  const [students, tiers] = await Promise.all([listAdminStudents(), getStudentTiers()]);
  return <AdminStudentsView students={students} tiers={tiers} />;
}
