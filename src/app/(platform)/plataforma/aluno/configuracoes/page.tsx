import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { Settings } from "@/features/platform/student/settings";
import { SettingsLive } from "@/features/platform/student/settings-live";
import { requireRole } from "@/server/auth/session";
import { getMyAccount } from "@/server/repositories/account";
import { getMyBilling } from "@/server/repositories/my-billing";
import { getStudentTiers } from "@/server/repositories/tiers";

export const metadata: Metadata = { title: "Configurações" };

export default async function Page() {
  const session = await requireRole("student");
  if (isDemo) return <Settings />;
  const [account, billing, tiers] = await Promise.all([getMyAccount(session), getMyBilling(), getStudentTiers()]);
  const tier = session.studentId ? (tiers[session.studentId] ?? null) : null;
  return <SettingsLive account={account} billing={billing} tier={tier} />;
}
