import { redirect } from "next/navigation";
import { isDemo } from "@/config/env";
import { routes } from "@/config/routes";
import { getSession, homeFor } from "@/server/auth/session";

/** Leva cada pessoa para a área correspondente à sua conta. */
export default async function PlatformIndex() {
  if (isDemo) redirect(routes.platform.student.home);
  const session = await getSession();
  redirect(session ? homeFor(session.role) : routes.auth.login);
}
