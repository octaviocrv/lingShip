import { currentMonth } from "@/lib/billing";
import { getBilling } from "@/server/repositories/billing";
import { hasFinanceAccess } from "@/server/auth/finance";
import type { Metadata } from "next";
import { AdminOverviewView } from "@/features/platform/admin/overview";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview, getAdminReviewUsage, getActivityTrend } from "@/server/repositories/admin";
import { listPendingReviews } from "@/server/repositories/contents";
import { getTeacherAgenda } from "@/server/repositories/lessons";

export const metadata: Metadata = { title: "Métricas · Administração" };

export default async function Page() {
  await requireAdmin();
  const [data, review, agenda, reviews, canManage, trend] = await Promise.all([
    getAdminOverview(),
    getAdminReviewUsage(),
    getTeacherAgenda(7),
    listPendingReviews(1),
    hasFinanceAccess(),
    getActivityTrend(6),
  ]);
  const month = currentMonth();
  const billing = canManage ? await getBilling(month) : null;
  const finance = billing && !billing.pendingMigration ? {
    month, expected: billing.rows.some(row => row.plan || row.payment) ? billing.summary.expected : null, received: billing.summary.received
  } : null;
  return <AdminOverviewView data={data} review={review} live={{ finance, canManageFinance: canManage, agenda, pendingReviews: reviews.total, trend }} />;
}
