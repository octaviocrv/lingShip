import type { Metadata } from "next";
import { StudentActivities } from "@/features/platform/contents/student-contents";

export const metadata: Metadata = { title: "Minhas tarefas" };

export default async function Page({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  return <StudentActivities filter={(await searchParams).filtro} />;
}
