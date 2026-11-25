import type { Metadata } from "next";
import { StudentReview } from "@/features/platform/flashcards/student-review";
import { requireRole } from "@/server/auth/session";
import { getMyReview } from "@/server/repositories/flashcards";

export const metadata: Metadata = { title: "Revisão" };

export default async function Page() {
  const session = await requireRole("student");
  const review = await getMyReview(session.studentId);
  // a chave recomeça a sessão de revisão quando a lista do dia muda
  return <StudentReview key={review.due.map((c) => c.id).join(",")} review={review} />;
}
