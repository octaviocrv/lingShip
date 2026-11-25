import type { Metadata } from "next";
import { AdminFinanceView } from "@/features/platform/admin/finance";
import { BillingPendingMigration } from "@/features/platform/billing/pending-migration";
import { requireAdmin } from "@/server/auth/session";
import { getAdminFinance } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Financeiro e comercial · Administração" };

export default async function Page() {
  await requireAdmin();
  const data = await getAdminFinance();
  if (!data) return <BillingPendingMigration title="Financeiro e comercial" />;
  return <AdminFinanceView data={data} />;
}
