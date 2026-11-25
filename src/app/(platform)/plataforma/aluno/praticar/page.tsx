import type { Metadata } from "next";
import { StudentPractice } from "@/features/platform/student/practice";

export const metadata: Metadata = { title: "Praticar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  return <StudentPractice kind={(await searchParams).tipo} />;
}
