import type { Metadata } from "next";
import { TeacherContentPage } from "@/features/platform/contents/teacher-content-page";

export const metadata: Metadata = { title: "Atividade" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TeacherContentPage type="activity" contentId={(await params).id} />;
}
