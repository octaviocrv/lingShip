import type { Metadata } from "next";
import { ActivityDetail } from "@/features/platform/contents/student-contents";

export const metadata: Metadata = { title: "Tarefa" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ActivityDetail activityId={(await params).id} />;
}
