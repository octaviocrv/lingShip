import type { Metadata } from "next";
import { AdminActivityView } from "@/features/platform/admin/activity";
import { requireAdmin } from "@/server/auth/session";
import { getAuditEvents } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Atividade · Administração" };

const LIMIT = 200;

export default async function Page() {
  await requireAdmin();
  return <AdminActivityView events={await getAuditEvents(LIMIT)} limit={LIMIT} />;
}
