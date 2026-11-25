import type { Metadata } from "next";
import { TeacherContentPage } from "@/features/platform/contents/teacher-content-page";

export const metadata: Metadata = { title: "Material" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TeacherContentPage type="material" contentId={(await params).id} />;
}
