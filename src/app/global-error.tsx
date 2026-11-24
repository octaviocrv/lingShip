"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback";
import "./globals.css";

/** Último recurso: erro no próprio layout raiz. Substitui a página inteira, então traz seu html/body. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body className="grid min-h-svh place-items-center bg-snow px-4 py-10 text-ink">
        <div className="w-full max-w-lg">
          <ErrorState onRetry={reset} reference={error.digest} />
        </div>
      </body>
    </html>
  );
}
