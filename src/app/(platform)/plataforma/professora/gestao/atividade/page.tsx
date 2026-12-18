import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { routes } from "@/config/routes";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { title: "Gestão" };

export default async function Page() {
  await requireRole("teacher");
  redirect(routes.platform.management.home);
}
