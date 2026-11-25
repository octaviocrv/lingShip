import type { Metadata } from "next";
import { StudentMaterials } from "@/features/platform/contents/student-contents";

export const metadata: Metadata = { title: "Materiais" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[]; tipo?: string | string[] }> }) {
  const { q, tipo } = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 120);
  return <StudentMaterials filter={{ q: one(q), tipo: one(tipo) }} />;
}
