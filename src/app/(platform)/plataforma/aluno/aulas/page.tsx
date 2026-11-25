import type { Metadata } from "next";
import { MyClasses } from "@/features/platform/student/classes";
import { requireRole } from "@/server/auth/session";
import { getMyJourney } from "@/server/repositories/journey";
import { getMyLessons } from "@/server/repositories/lessons";

export const metadata: Metadata = { title: "Minhas aulas" };

export default async function Page({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const session = await requireRole("student");
  const [{ aviso }, lessons, journey] = await Promise.all([searchParams, getMyLessons(session.studentId), getMyJourney(session.studentId)]);
  return <MyClasses lessons={lessons} journey={journey} notice={aviso === "sem-link" ? "sem-link" : undefined} />;
}
