import type { ReactNode } from "react";
import { CheckCircle2, CircleAlert, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Aviso em linha (login, formulários, painéis). Um só componente para todos os tons, para que
 * o feedback tenha sempre a mesma cara: ícone + título curto + explicação + o que fazer.
 *
 *  - info     informa, sem urgência (ex.: "em breve")
 *  - success  deu certo
 *  - warning  precisa de atenção ou de um ajuste (ex.: campo faltando, muitas tentativas)
 *  - error    não funcionou (ex.: credenciais incorretas, falha ao salvar)
 *
 * Cor nunca é o único sinal: o ícone e o texto também mudam. `scale="em"` acompanha telas que
 * dimensionam tudo em em (login); `rem` é o padrão da plataforma.
 */
export type NoticeTone = "info" | "success" | "warning" | "error";

const tones: Record<NoticeTone, { icon: LucideIcon; box: string; badge: string; title: string }> = {
  info: { icon: Info, box: "border-purple/15 bg-white/75", badge: "bg-surface text-purple", title: "text-midnight" },
  success: { icon: CheckCircle2, box: "border-success/20 bg-success-soft", badge: "bg-white/70 text-success", title: "text-midnight" },
  warning: { icon: TriangleAlert, box: "border-warning/20 bg-warning-soft", badge: "bg-white/70 text-warning", title: "text-midnight" },
  error: { icon: CircleAlert, box: "border-coral/25 bg-coral/10", badge: "bg-white/70 text-coral-deep", title: "text-midnight" },
};

export function Notice({
  tone = "info",
  title,
  children,
  action,
  scale = "rem",
  className,
  id,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  /** o que fazer a seguir (link ou botão) */
  action?: ReactNode;
  scale?: "rem" | "em";
  className?: string;
  id?: string;
}) {
  const t = tones[tone];
  const Icon = t.icon;
  const em = scale === "em";

  return (
    <div
      id={id}
      // erro é lido na hora por leitores de tela; os demais, quando houver pausa
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "fb-in flex items-start border",
        em ? "gap-[0.75em] rounded-[1em] px-[1.1em] py-[0.9em] text-[0.9em]" : "gap-3 rounded-tile px-4 py-3.5 text-[0.86rem]",
        t.box,
        className,
      )}
    >
      <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full", em ? "size-[1.9em]" : "size-7", t.badge)}>
        <Icon className={em ? "size-[1.1em]" : "size-4"} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className={cn("font-semibold leading-snug", t.title)}>{title}</p>}
        {children && <div className={cn("text-ink", title ? (em ? "mt-[0.2em]" : "mt-0.5") : undefined)}>{children}</div>}
        {action && <div className={em ? "mt-[0.6em]" : "mt-2"}>{action}</div>}
      </div>
    </div>
  );
}
