import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { routes } from "@/config/routes";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { title: "Ficha do aluno" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>;searchParams:Promise<{aba?:string}> }) {
  await requireRole("teacher");
  const [{ id }, { aba }] = await Promise.all([params, searchParams]);
  redirect(routes.platform.teacher.studentDetails(id, aba));
}
