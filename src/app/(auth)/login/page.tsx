import type { Metadata } from "next";
import { LoginForm, type LoginNotice } from "@/features/auth/components/login-form";
import { loginContent } from "@/features/auth/content/login";
import { safeNext } from "@/features/auth/validation";
import { backendMode } from "@/config/env";

export const metadata: Metadata = {
  title: loginContent.meta.title,
  description: loginContent.meta.description,
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const { next, erro } = await searchParams;
  // aviso quando a plataforma não está configurada (produção sem Supabase) ou o link do e-mail falhou
  const notice: LoginNotice | null =
    backendMode === "unavailable"
      ? { tone: "info", title: loginContent.noticeTitles.unavailable, text: loginContent.notices.unavailable }
      : erro === "link"
        ? { tone: "warning", title: "Link vencido", text: loginContent.errors.linkExpired }
        : null;
  return <LoginForm next={safeNext(next)} initialNotice={notice} />;
}
