import type { Metadata } from "next";
import { LessonPage } from "@/features/platform/courses/student-courses";

type Props = { params: Promise<{ slug: string; aula: string }> };

export const metadata: Metadata = { title: "Aula" };

/** `slug` é o id do curso e `aula` o id da aula (uuid). */
export default async function Page({ params }: Props) {
  const { slug, aula } = await params;
  return <LessonPage courseId={slug} lessonId={aula} />;
}
