import type { Metadata } from "next";
import { BillingView } from "@/features/platform/billing/billing-view";
import { BillingPendingMigration } from "@/features/platform/billing/pending-migration";
import { currentMonth, isMonth } from "@/lib/billing";
import { requireAdmin } from "@/server/auth/session";
import { getBilling } from "@/server/repositories/billing";

export const metadata: Metadata = { title: "Mensalidades · Administração" };

export default async function Page({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin();
  const { mes } = await searchParams;
  const data = await getBilling(isMonth(mes) ? mes : currentMonth());
  if (data.pendingMigration) return <BillingPendingMigration />;
  return <BillingView data={data} />;
}
