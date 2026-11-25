import type { Metadata } from "next";
import { BillingView } from "@/features/platform/billing/billing-view";
import { BillingPendingMigration } from "@/features/platform/billing/pending-migration";
import { currentMonth, isMonth } from "@/lib/billing";
import { PageHeader } from "@/features/platform/components/ui";
import { hasFinanceAccess } from "@/server/auth/finance";
import { ReferencePanel } from "@/features/platform/billing/reference-panel";
import { getBilling } from "@/server/repositories/billing";

export const metadata: Metadata = { title: "Inteligência financeira para a Vanessa" };

export default async function Page({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  if (!(await hasFinanceAccess())) {
    return <PageHeader title="Inteligência financeira para a Vanessa" description="Acesso exclusivo da Vanessa. Entre com a conta dela para consultar mensalidades, valores previstos e recebimentos por aluno." />;
  }
  const { mes } = await searchParams;
  const data = await getBilling(isMonth(mes) ? mes : currentMonth());
  if (data.pendingMigration) return <BillingPendingMigration />;
  return <BillingView data={data}><ReferencePanel month={data.month}/></BillingView>;
}
