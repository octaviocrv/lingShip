import type { Metadata } from "next";
import { AdminOverviewView } from "@/features/platform/admin/overview";
import { requireAdmin } from "@/server/auth/session";
import { getAdminFinance, getAdminOverview, getAdminReviewUsage, getProductionTrend } from "@/server/repositories/admin";
import { listPendingReviews } from "@/server/repositories/contents";
import { getTeacherAgenda } from "@/server/repositories/lessons";

export const metadata: Metadata = { title: "Administração" };

export default async function Page() {
  await requireAdmin();
  const [data, review, agenda, reviews, finance, trend] = await Promise.all([
    getAdminOverview(),
    getAdminReviewUsage(),
    getTeacherAgenda(7),
    listPendingReviews(1),
    getAdminFinance(),
    getProductionTrend(6),
  ]);
  return <AdminOverviewView data={data} review={review} live={{ agenda, pendingReviews: reviews.total, finance, trend }} />;
}
