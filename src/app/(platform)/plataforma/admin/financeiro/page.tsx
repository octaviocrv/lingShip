import type { Metadata } from "next";
import { AdminFinanceView } from "@/features/platform/admin/finance";
import { requireAdmin } from "@/server/auth/session";
import { getAdminFinance } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Financeiro e comercial · Administração" };

export default async function Page() {
  await requireAdmin();
  return <AdminFinanceView data={await getAdminFinance()} />;
}
