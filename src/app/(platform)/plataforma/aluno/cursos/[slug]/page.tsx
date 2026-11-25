import type { Metadata } from "next";
import { CoursePage } from "@/features/platform/courses/student-courses";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: "Curso" };

/** `slug` é o id do curso (uuid). O banco só devolve o curso se estiver publicado e liberado para o aluno. */
export default async function Page({ params }: Props) {
  return <CoursePage courseId={(await params).slug} />;
}
