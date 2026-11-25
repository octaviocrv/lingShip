"use client";

import { useState, type ReactNode } from "react";
import { Btn } from "../components/ui";

/** Botão de ação destrutiva com confirmação em dois cliques (sem janela do navegador). */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Sim, excluir",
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
      <Btn variant={variant} size={size} className={className} onClick={() => setAsking(true)} disabled={pending}>
        {children}
      </Btn>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <Btn
        size={size}
        variant="dark"
        loading={pending}
        onClick={() => {
          onConfirm();
          setAsking(false);
        }}
      >
        {confirmLabel}
      </Btn>
      <Btn size={size} variant="ghost" onClick={() => setAsking(false)}>
        Cancelar
      </Btn>
    </span>
  );
}
