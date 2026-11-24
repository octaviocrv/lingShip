import type { Metadata } from "next";
import { AdminContentView } from "@/features/platform/admin/content";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Conteúdo e uso · Administração" };

export default async function Page() {
  await requireAdmin();
  return <AdminContentView data={await getAdminOverview()} />;
}
