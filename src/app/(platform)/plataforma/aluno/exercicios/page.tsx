import type { Metadata } from "next";
import { StudentActivities } from "@/features/platform/contents/student-contents";

export const metadata: Metadata = { title: "Exercícios" };

export default function Page() {
  return <StudentActivities />;
}
