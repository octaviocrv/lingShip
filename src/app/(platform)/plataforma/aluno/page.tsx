import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { StudentHome } from "@/features/platform/student/home";
import { StudentHomeLive } from "@/features/platform/student/home-live";
import { requireRole } from "@/server/auth/session";
import { listMyActivities } from "@/server/repositories/contents";
import { getMyJourney } from "@/server/repositories/journey";
import { getMyLessons } from "@/server/repositories/lessons";
import { getStudentTiers } from "@/server/repositories/tiers";

export const metadata: Metadata = { title: "Início" };

export default async function Page() {
  const session = await requireRole("student");
  if (isDemo) return <StudentHome />;
  const [journey, lessons, activities, tiers] = await Promise.all([
    getMyJourney(session.studentId),
    getMyLessons(session.studentId),
    listMyActivities(session.studentId),
    getStudentTiers(),
  ]);
  const tier = session.studentId ? (tiers[session.studentId] ?? null) : null;
  return <StudentHomeLive name={session.fullName} journey={journey} lessons={lessons} activities={activities} tier={tier} />;
}
