import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { routes } from "@/config/routes";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Alunos · Administração" };

export default async function Page() {
  await requireAdmin();
  redirect(routes.platform.admin.students);
}
