import type { Metadata } from "next";
import { TeacherCoursePage } from "@/features/platform/courses/teacher-course-page";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: "Montagem do curso" };

/** `slug` é o id do curso (uuid). */
export default async function Page({ params }: Props) {
  return <TeacherCoursePage courseId={(await params).slug} />;
}
