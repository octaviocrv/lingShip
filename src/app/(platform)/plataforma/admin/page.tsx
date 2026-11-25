import type { Metadata } from "next";
import { AdminOverviewView } from "@/features/platform/admin/overview";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview, getAdminReviewUsage } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Administração" };

export default async function Page() {
  await requireAdmin();
  const [data, review] = await Promise.all([getAdminOverview(), getAdminReviewUsage()]);
  return <AdminOverviewView data={data} review={review} />;
}
