import type { Metadata } from "next";
import { AdminOverviewView } from "@/features/platform/admin/overview";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview, getAuditEvents } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Administração" };

export default async function Page() {
  await requireAdmin();
  const [data, recent] = await Promise.all([getAdminOverview(), getAuditEvents(8)]);
  return <AdminOverviewView data={data} recent={recent} />;
}
