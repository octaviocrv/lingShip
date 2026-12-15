import type { Metadata } from "next";
import { TeacherOverview } from "@/features/platform/teacher/overview";
import { requireRole } from "@/server/auth/session";
import { listPendingReviews } from "@/server/repositories/contents";
import { getTeacherAgenda } from "@/server/repositories/lessons";
import { timed } from "@/server/perf";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page() {
  await timed("sessão", requireRole("teacher"));
  const [agenda, reviews] = await Promise.all([
    timed("agenda", getTeacherAgenda(2, { photos: true })),
    timed("entregas", listPendingReviews()),
  ]);
  return <TeacherOverview agenda={agenda} reviews={reviews} />;
}
