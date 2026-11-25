import type { Metadata } from "next";
import { AdminOverviewView } from "@/features/platform/admin/overview";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Administração" };

export default async function Page() {
  await requireAdmin();
  return <AdminOverviewView data={await getAdminOverview()} />;
}
