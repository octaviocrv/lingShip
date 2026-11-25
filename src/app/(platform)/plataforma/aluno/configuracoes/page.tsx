import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { Settings } from "@/features/platform/student/settings";
import { SettingsLive } from "@/features/platform/student/settings-live";
import { requireRole } from "@/server/auth/session";
import { getMyAccount } from "@/server/repositories/account";

export const metadata: Metadata = { title: "Configurações" };

export default async function Page() {
  const session = await requireRole("student");
  if (isDemo) return <Settings />;
  return <SettingsLive account={await getMyAccount(session)} />;
}
