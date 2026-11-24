import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { SetPasswordForm } from "@/features/auth/components/set-password-form";
import { loginContent } from "@/features/auth/content/login";
import { getSession } from "@/server/auth/session";

export const metadata: Metadata = { title: loginContent.setPassword.meta.title };

/** Tela aberta pelo link do convite/recuperação: a pessoa já tem sessão e só define a senha. */
export default async function SetPasswordPage() {
  if (backendMode !== "supabase" || !(await getSession())) redirect(routes.auth.login);
  return <SetPasswordForm />;
}
