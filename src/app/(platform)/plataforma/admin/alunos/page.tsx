import type { Metadata } from "next";
import { AdminStudentsView } from "@/features/platform/admin/students";
import { requireAdmin } from "@/server/auth/session";
import { listAdminStudents } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Cadastros e acessos · Administração" };

export default async function Page() {
  await requireAdmin();
  return <AdminStudentsView students={await listAdminStudents()} />;
}
