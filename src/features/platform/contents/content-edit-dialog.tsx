"use client";

import { createContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, FolderOpen } from "lucide-react";
import { cn } from "@/lib/cn";
import { ModalDialog } from "../components/form-dialog";
import { closeAction } from "../lessons/modal-ui";

export const AudienceEditContext = createContext<{ dirty: boolean; setDirty: (dirty: boolean) => void }>({ dirty: false, setDirty: () => {} });

/**
 * "Editar conteúdo" em modal sobre a lista (visual do Agendar aula). O conteúdo (formulário,
 * arquivos e entregas) vem pronto do servidor; fechar volta para a lista, mantendo o filtro.
 */
export function ContentEditDialog({ type, title, published, closeHref, children }: { type: "material" | "activity"; title: string; published: boolean; closeHref: string; children: ReactNode }) {
  const router = useRouter();
  const [audienceDirty, setAudienceDirty] = useState(false);
  const close = () => router.replace(closeHref, { scroll: false });
  const Icon = type === "material" ? FolderOpen : ClipboardList;
  return (
    <ModalDialog
      size="lg"
      title={type === "material" ? "Editar material" : "Editar tarefa"}
      subtitle={`${title} · ${published ? "Publicado" : "Rascunho"}`}
      icon={<Icon strokeWidth={1.8} />}
      onClose={close}
      footer={<button type="button" onClick={close} className={cn(closeAction)}>Fechar</button>}
    >
      <AudienceEditContext.Provider value={{ dirty: audienceDirty, setDirty: setAudienceDirty }}>
        {children}
      </AudienceEditContext.Provider>
    </ModalDialog>
  );
}
