"use client";

import { useState, type ReactNode } from "react";
import { Btn } from "../components/ui";

/**
 * Botão de ação destrutiva com confirmação em dois cliques (sem janela do navegador).
 * Tudo em vermelho: o gatilho em texto/contorno e a confirmação preenchida, com o verbo da ação
 * (ex.: "Excluir módulo"). "Voltar" desiste.
 */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Excluir",
  pending,
  className,
  variant = "ghost",
  size = "sm",
}: {
  onConfirm: () => void;
  children: ReactNode;
  confirmLabel?: string;
  pending?: boolean;
  className?: string;
  variant?: "ghost" | "secondary";
  size?: "sm" | "md";
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Btn variant={variant === "secondary" ? "dangerOutline" : "dangerGhost"} size={size} className={className} onClick={() => setAsking(true)} disabled={pending}>
        {children}
      </Btn>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <Btn
        size={size}
        variant="danger"
        loading={pending}
        onClick={() => {
          onConfirm();
          setAsking(false);
        }}
      >
        {confirmLabel}
      </Btn>
      <Btn size={size} variant="secondary" onClick={() => setAsking(false)}>
        Voltar
      </Btn>
    </span>
  );
}
