import type { Metadata } from "next";
import { Settings } from "@/features/platform/student/settings";
import { SettingsLive } from "@/features/platform/student/settings-live";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { title: "Configurações" };

export default async function Page() {
  const session = await requireRole("student");
  return session.demo ? <Settings /> : <SettingsLive session={session} />;
}
