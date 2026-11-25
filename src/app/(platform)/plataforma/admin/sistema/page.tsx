import type { Metadata } from "next";
import { AdminSystemView } from "@/features/platform/admin/system";
import { requireAdmin } from "@/server/auth/session";
import { getSecurityReport } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Sistema · Administração" };

export default async function Page() {
  await requireAdmin();
  return <AdminSystemView security={await getSecurityReport()} />;
}
