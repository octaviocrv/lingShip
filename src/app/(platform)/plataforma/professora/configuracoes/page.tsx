import type { Metadata } from "next";
import { TeacherSettings } from "@/features/platform/teacher/settings";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { title: "Configurações" };

export default async function Page() {
  const session = await requireRole("teacher");
  return <TeacherSettings name={session.fullName} email={session.email} photoUrl={session.avatarUrl ?? null} role={session.role} demo={session.demo} />;
}
