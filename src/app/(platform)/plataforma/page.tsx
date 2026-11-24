import { redirect } from "next/navigation";
import { isDemo } from "@/config/env";
import { routes } from "@/config/routes";
import { getSession, homeFor } from "@/server/auth/session";

/** Porta de entrada: leva cada pessoa para a área do seu papel. */
export default async function PlatformIndex() {
  if (isDemo) redirect(routes.platform.student.home);
  const session = await getSession();
  redirect(session ? homeFor(session.role) : routes.auth.login);
}
