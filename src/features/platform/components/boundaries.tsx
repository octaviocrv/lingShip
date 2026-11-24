"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/feedback";
import { messages } from "@/config/messages";
import { btnClass } from "./ui";

/**
 * Peças usadas pelos error.tsx, not-found.tsx e loading.tsx de cada área (aluno, professora,
 * administração). A moldura da área (menu lateral e barra superior) continua na tela.
 */
export function PlatformError({ error, reset, homeHref }: { error: Error & { digest?: string }; reset: () => void; homeHref: string }) {
  useEffect(() => {
    // o detalhe técnico fica só no registro; a pessoa vê a mensagem humana
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      onRetry={reset}
      reference={error.digest}
      actions={
        <Link href={homeHref} className={btnClass("secondary")}>
          Voltar ao início
        </Link>
      }
    />
  );
}

export function PlatformNotFound({ homeHref }: { homeHref: string }) {
  return (
    <EmptyState
      icon={Compass}
      title={messages.error.notFound.title}
      description={messages.error.notFound.description}
      action={
        <Link href={homeHref} className={btnClass("primary")}>
          Voltar ao início
        </Link>
      }
    />
  );
}

export const PlatformLoading = () => <PageSkeleton />;
