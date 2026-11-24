import type { Metadata } from "next";
import { AdminUsersView } from "@/features/platform/admin/users";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview, getAdminUsers, listAdminStudents } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Acessos · Administração" };

export default async function Page() {
  await requireAdmin();
  const [users, students, overview] = await Promise.all([getAdminUsers(), listAdminStudents(), getAdminOverview()]);
  return <AdminUsersView users={users} students={students} signedIn30d={overview.users.signed_in_30d} />;
}
