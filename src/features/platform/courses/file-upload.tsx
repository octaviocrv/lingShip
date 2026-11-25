"use client";

import { useRef, useState, type ReactNode } from "react";
import type { ActionState } from "@/domain/types";
import { Notice } from "@/components/feedback";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Btn } from "../components/ui";
import type { PreparedUpload } from "./actions";
import { ACCEPT, isAllowedMime, MAX_UPLOAD_BYTES, maxLabel, type UploadKind } from "./limits";

type Result = NonNullable<ActionState>;
export type UploadedFile = { path: string; name: string; size: number; mime: string };

/**
 * Botão de enviar arquivo. O arquivo vai DIRETO do navegador para o Storage (URL assinada pelo
 * servidor), sem passar pelo Next, para aguentar vídeos grandes. Depois do envio chama
 * `onUploaded`, que grava no banco (ação do servidor) e devolve o resultado.
 */
export function FileUpload({
  kind,
  bucket,
  prepare,
  label,
  icon,
  variant = "soft",
  onUploaded,
}: {
  kind: UploadKind;
  bucket: string;
  /** ação do servidor que confere a permissão e devolve a URL assinada de envio */
  prepare: (file: { name: string; size: number; mime: string }) => Promise<PreparedUpload>;
  label: string;
  icon?: ReactNode;
  variant?: "soft" | "secondary";
  onUploaded: (file: UploadedFile) => Promise<Result>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function handle(file: File) {
    setError(null);
    setDone(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Esse arquivo tem mais de ${maxLabel}. Comprima o vídeo ou envie um arquivo menor.`);
      return;
    }
    if (!isAllowedMime(kind, file.type)) {
      setError("Esse tipo de arquivo não é aceito aqui.");
      return;
    }
    setBusy(true);
    try {
      const prepared = await prepare({ name: file.name, size: file.size, mime: file.type });
      if (!prepared.ok) return setError(prepared.message);

      const supabase = createBrowserSupabase();
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .uploadToSignedUrl(prepared.path, prepared.token, file, { contentType: file.type });
      if (uploadError) return setError("O envio não terminou. Confira sua conexão e tente de novo.");

      const saved = await onUploaded({ path: prepared.path, name: file.name, size: file.size, mime: file.type });
      if (saved.ok) {
        setDone(saved.message);
        window.setTimeout(() => setDone(null), 4000);
      } else setError(saved.message);
    } catch {
      setError("O envio não terminou. Confira sua conexão e tente de novo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT[kind]}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handle(file);
        }}
      />
      <Btn variant={variant} size="sm" loading={busy} onClick={() => input.current?.click()}>
        {!busy && icon}
        {busy ? "Enviando… não feche a página" : label}
      </Btn>
      {done && (
        <Notice tone="success" className="mt-2.5">
          {done}
        </Notice>
      )}
      {error && (
        <Notice tone="error" className="mt-2.5">
          {error}
        </Notice>
      )}
    </div>
  );
}
