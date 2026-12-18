"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Avatar, Btn } from "./ui";
import { removeMyAvatarAction, updateMyAvatarAction } from "../account/actions";

const MAX_SIDE = 512;

/** Reduz a foto no navegador (lado maior 512 px, WebP): envio rápido e dentro do limite do servidor. */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.85));
  if (!blob) throw new Error("falha ao reduzir a imagem");
  return new File([blob], "foto.webp", { type: "image/webp" });
}

/** Foto de perfil (aluno e equipe): escolher, trocar e remover. */
export function AvatarForm({ initials, name, photoUrl }: { initials: string; name: string; photoUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionState>(null);

  function onPick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ ok: false, message: "Escolha um arquivo de imagem." });
    start(async () => {
      try {
        const fd = new FormData();
        fd.set("photo", await shrink(file));
        const result = await updateMyAvatarAction(null, fd);
        setState(result);
        if (result?.ok) router.refresh();
      } catch {
        setState({ ok: false, message: "Não foi possível ler essa imagem. Tente outra." });
      }
      if (input.current) input.current.value = "";
    });
  }

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar src={photoUrl ?? undefined} initials={initials} alt={photoUrl ? name : undefined} size="lg" />
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="avatar-file" onChange={(e) => onPick(e.target.files?.[0])} />
          <Btn type="button" size="sm" variant="secondary" disabled={pending} onClick={() => input.current?.click()}>
            <Camera aria-hidden />
            {photoUrl ? "Trocar foto" : "Enviar foto"}
          </Btn>
          {photoUrl && (
            <Btn type="button" size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => {
              const result = await removeMyAvatarAction();
              setState(result);
              if (result?.ok) router.refresh();
            })}>
              <Trash2 aria-hidden />
              Remover
            </Btn>
          )}
        </div>
      </div>
      <p className="mt-2 text-[0.78rem] text-muted">JPG, PNG ou WebP. A foto é reduzida automaticamente.</p>
      <ActionFeedback state={state} />
    </div>
  );
}
