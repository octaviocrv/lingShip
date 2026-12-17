"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const SIGNED_URL_SECONDS = 60 * 60 * 3;

/** A prévia é assinada só quando entra na área visível; o arquivo original fica intacto. */
export function StudentPhoto({ path, originalUrl, caption }: { path: string; originalUrl: string | null; caption: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [usingOriginal, setUsingOriginal] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    setUsingOriginal(false);
    try {
      const { data, error } = await createBrowserSupabase().storage.from("student-media").createSignedUrl(path, SIGNED_URL_SECONDS, {
        transform: { width: 960, quality: 85, resize: "contain" },
      });
      if (error || !data?.signedUrl) throw new Error("Prévia indisponível");
      setSrc(data.signedUrl);
    } catch {
      if (originalUrl) {
        setUsingOriginal(true);
        setSrc(originalUrl);
      } else {
        setSrc(null);
        setState("error");
      }
    }
  }, [originalUrl, path]);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const task = window.setTimeout(() => void load(), 0);
      return () => window.clearTimeout(task);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void load();
      }
    }, { rootMargin: "240px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [load]);

  return <div ref={container} className="min-h-32">
    {src && state !== "error" ? <a href={originalUrl ?? src} target="_blank" rel="noopener noreferrer" className="inline-block max-w-full">
      {/* A URL já aponta para uma transformação do Storage privado; o Next não deve guardar uma URL assinada em cache. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={caption} loading="lazy" decoding="async" className="h-auto max-h-72 max-w-full rounded-[12px] object-contain" onLoad={() => setState("ready")} onError={() => {
        if (!usingOriginal && originalUrl) {
          setUsingOriginal(true);
          setSrc(originalUrl);
        } else {
          setSrc(null);
          setState("error");
        }
      }} />
    </a> : null}
    {state === "loading" && <p role="status" className="text-[0.82rem] text-[#5a5370]">Carregando foto…</p>}
    {state === "error" && <div role="alert" className="text-[0.82rem] text-[#9a3412]">Não foi possível carregar esta foto. <button type="button" onClick={() => void load()} className="font-semibold underline">Tentar novamente</button></div>}
  </div>;
}
