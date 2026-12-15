"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Toast: aviso pontual no canto inferior direito, o nível mais leve das mensagens de erro.
 *  - fila de no máximo 3 (o mais antigo sai quando chega o quarto);
 *  - sucesso e info somem sozinhos; erro COM ação fica até a pessoa fechar; erro sem ação some mais devagar;
 *  - o relógio pausa com o mouse ou o foco em cima;
 *  - role="alert" para erro, role="status" para o resto. Ícone + texto: nunca só cor.
 * Enquanto um diálogo modal está aberto, a fila é desenhada DENTRO dele (senão ficaria atrás e
 * inerte, sem poder clicar em "Tentar novamente").
 */
export type ToastTone = "error" | "warning" | "success" | "info";

export type ToastInput = {
  tone?: ToastTone;
  title: string;
  description?: string;
  /** ação do toast (ex.: "Tentar novamente"); em erro, o toast fica até ser fechado */
  action?: { label: string; onClick: () => void };
};

type ToastItem = ToastInput & { id: number; tone: ToastTone };

const MAX_VISIBLE = 3;
const AUTO_CLOSE_MS = 5_000;
const ERROR_AUTO_CLOSE_MS = 9_000;

type Api = { toast: (input: ToastInput) => number; dismiss: (id: number) => void };
const ToastContext = createContext<Api | null>(null);

export function useToast(): Api {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast precisa estar dentro de <ToastProvider>.");
  return api;
}

const tones: Record<ToastTone, { icon: LucideIcon; badge: string }> = {
  error: { icon: CircleAlert, badge: "bg-coral/10 text-coral-deep" },
  warning: { icon: TriangleAlert, badge: "bg-[#fff6ef] text-[#9a3412]" },
  success: { icon: CheckCircle2, badge: "bg-success-soft text-success" },
  info: { icon: Info, badge: "bg-surface text-purple" },
};

const focusRing = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

/** milissegundos até sumir sozinho; `null` = fica até fechar */
function lifetime(item: ToastItem): number | null {
  if (item.tone === "error") return item.action ? null : ERROR_AUTO_CLOSE_MS;
  return AUTO_CLOSE_MS;
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const { icon: Icon, badge } = tones[item.tone];
  const [paused, setPaused] = useState(false);
  const remaining = useRef(lifetime(item));
  const startedAt = useRef(0);

  useEffect(() => {
    if (remaining.current === null || paused) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(onClose, remaining.current);
    return () => {
      window.clearTimeout(timer);
      // guarda o que faltava para retomar depois da pausa
      remaining.current = Math.max(1_000, (remaining.current ?? 0) - (Date.now() - startedAt.current));
    };
  }, [paused, onClose]);

  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="fb-in pointer-events-auto flex items-start gap-3 rounded-2xl border border-hairline bg-card p-4 shadow-[0_12px_32px_-12px_rgb(43_33_64/0.28)]"
    >
      <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full", badge)}>
        <Icon className="size-[18px]" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[0.9rem] font-bold leading-snug text-midnight">{item.title}</p>
        {item.description && <p className="mt-0.5 text-[0.84rem] leading-snug text-ink">{item.description}</p>}
        {item.action && (
          <button
            type="button"
            onClick={() => {
              onClose();
              item.action?.onClick();
            }}
            className={cn("-ml-2 mt-1 inline-flex min-h-11 cursor-pointer items-center rounded-full px-2 text-[0.86rem] font-bold text-[#4c1fb0] hover:underline", focusRing)}
          >
            {item.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={onClose}
        className={cn("-mr-1 -mt-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-midnight", focusRing)}
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** Onde desenhar a fila: dentro do diálogo modal aberto (o mais recente) ou no corpo da página. */
function pickHost(): HTMLElement {
  const open = document.querySelectorAll<HTMLElement>("dialog[open]");
  return open.length ? open[open.length - 1] : document.body;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback((input: ToastInput) => {
    const id = ++counter.current;
    setItems((list) => [...list, { ...input, id, tone: input.tone ?? "info" }].slice(-MAX_VISIBLE));
    return id;
  }, []);
  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  // acompanha diálogos que abrem e fecham
  useEffect(() => {
    const update = () => setHost((current) => {
      const next = pickHost();
      return current === next ? current : next;
    });
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    return () => observer.disconnect();
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {host &&
        createPortal(
          <section aria-label="Avisos" className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-3 sm:bottom-6 sm:right-6">
            {items.map((item) => (
              <ToastCard key={item.id} item={item} onClose={() => dismiss(item.id)} />
            ))}
          </section>,
          host,
        )}
    </ToastContext.Provider>
  );
}
