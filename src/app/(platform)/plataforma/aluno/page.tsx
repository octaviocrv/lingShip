import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { StudentHome } from "@/features/platform/student/home";
import { StudentHomeLive } from "@/features/platform/student/home-live";
import { requireRole } from "@/server/auth/session";
import { getMyJourney } from "@/server/repositories/journey";

export const metadata: Metadata = { title: "Início" };

export default async function Page() {
  const session = await requireRole("student");
  if (isDemo) return <StudentHome />;
  return <StudentHomeLive name={session.fullName} journey={await getMyJourney(session.studentId)} />;
}
