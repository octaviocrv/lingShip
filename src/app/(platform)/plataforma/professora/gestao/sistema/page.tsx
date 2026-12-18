import type { Metadata } from "next";
import { AdminSystemView } from "@/features/platform/admin/system";
import { requireRole } from "@/server/auth/session";
import { getSecurityReport } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Sistema · Professora" };

export default async function Page() {
  await requireRole("teacher");
  return <AdminSystemView security={await getSecurityReport()} />;
}
