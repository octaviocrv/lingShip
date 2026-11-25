import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { StudentHome } from "@/features/platform/student/home";
import { StudentHomeLive } from "@/features/platform/student/home-live";
import { requireRole } from "@/server/auth/session";
import { listMyActivities, listMyMaterials } from "@/server/repositories/contents";
import { getMyReview } from "@/server/repositories/flashcards";
import { getMyJourney } from "@/server/repositories/journey";
import { getMyLessons } from "@/server/repositories/lessons";

export const metadata: Metadata = { title: "Início" };

export default async function Page() {
  const session = await requireRole("student");
  if (isDemo) return <StudentHome />;
  const [journey, lessons, activities, materials, review] = await Promise.all([
    getMyJourney(session.studentId),
    getMyLessons(session.studentId),
    listMyActivities(session.studentId),
    listMyMaterials(),
    getMyReview(session.studentId),
  ]);
  return <StudentHomeLive name={session.fullName} journey={journey} lessons={lessons} activities={activities} materials={materials} reviewDue={review.due.length} />;
}
