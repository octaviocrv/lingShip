"use client";

import { createContext, useContext, useState, type FormHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { btnClass } from "../components/ui";

/*
 * Peças visuais do modal "Agendar aula" (visual de 09/12/2026), usadas pelas abas
 * "Aula avulsa" e "Horários fixos" para ficarem sempre iguais. Só valem para este modal.
 */

export const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";
export const field = "h-11 w-full rounded-[12px] border-[1.5px] border-[#8f84ab] bg-white px-3.5 text-[0.9rem] text-[#241b3a] outline-none transition-shadow focus:border-[#5b2bd0] focus:shadow-[0_0_0_4px_#e4dcfa]";

/** ações de texto das linhas: roxo para ajustar, laranja para o que remove/cancela */
const textAction = "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[0.86rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4";
export const linkAction = cn(textAction, "text-[#4c1fb0] hover:bg-[#ede7ff]", focus);
export const dangerAction = cn(textAction, "text-danger hover:bg-danger-soft", focus);

export const ghostAction = cn("inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.86rem] font-semibold text-[#4c1fb0] transition-colors hover:bg-[#ede7ff] disabled:cursor-not-allowed disabled:opacity-50", focus);
export const primaryAction = cn("inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#5b2bd0] px-6 text-[0.86rem] font-semibold text-white shadow-[0_6px_16px_rgba(91,43,208,0.3)] transition-colors hover:bg-[#4c1fb0] disabled:cursor-not-allowed disabled:opacity-60", focus);
/** botão de criar (Aula extra, Adicionar horário): o mesmo laranja primário do resto da plataforma */
export const addAction = cn(btnClass("primary", "md"), "shrink-0", focus);
export const closeAction = cn("inline-flex h-11 cursor-pointer items-center rounded-full border-[1.5px] border-[#8f84ab] bg-white px-6 text-[0.86rem] font-semibold text-[#241b3a] transition-colors hover:bg-[#f6f4fa]", focus);

export function Chip({ tone, icon, children }: { tone: "violet" | "green" | "amber" | "neutral"; icon?: ReactNode; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[0.74rem] font-bold",
        tone === "violet" && "bg-[#ede7ff] text-[#4c1fb0]",
        tone === "green" && "bg-[#e4f4ed] text-[#14532d]",
        tone === "amber" && "bg-[#ffe8d6] text-[#8a2f0a]",
        tone === "neutral" && "bg-[#ece8f5] text-[#5a5370]",
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-[0.8rem] font-semibold text-[#241b3a]">{children}</label>;
}

/** Cabeçalho de cada aba: título, contagem, apoio opcional e a ação principal à direita. Sem cartão em volta. */
export function Panel({ id, title, count, description, action, children }: { id: string; title: string; count: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-[220px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h3 id={id} className="text-[1.125rem] font-bold text-[#241b3a]">{title}</h3>
            <Chip tone="violet">{count}</Chip>
          </div>
          {description && <p className="mt-1.5 text-[0.86rem] leading-relaxed text-[#5a5370]">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Título de seção com divisor ("ESTA SEMANA ———"). */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <h4 className="text-[0.74rem] font-bold uppercase tracking-[0.1em] text-[#5a5370]">{children}</h4>
      <span aria-hidden className="h-px flex-1 bg-[#e6e1f0]" />
    </div>
  );
}

/** Formulário em cartão. Solto na aba: branco com borda. Dentro de uma linha (`nested`): lavanda. */
export function FormBox({ title, icon, nested = false, children, className, ...rest }: { title: string; icon: ReactNode; nested?: boolean; children: ReactNode } & FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form {...rest} className={cn("space-y-4 rounded-[14px] p-5", nested ? "mt-4 bg-[#f6f4fa]" : "mb-5 border border-[#e6e1f0] bg-white", className)}>
      <p className="flex items-center gap-2 text-[0.9rem] font-bold text-[#241b3a] [&_svg]:size-[18px] [&_svg]:text-[#5b2bd0]">
        {icon}
        {title}
      </p>
      {children}
    </form>
  );
}

/** Escolha de uma opção entre poucas, em botões (no lugar da lista nativa do navegador). */
export function PillGroup<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="space-y-1.5">
      <span aria-hidden className="block text-[0.8rem] font-semibold text-[#241b3a]">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-11 min-w-[64px] cursor-pointer items-center justify-center rounded-full border-[1.5px] px-4 text-[0.86rem] font-semibold transition-colors",
              value === option.value ? "border-[#5b2bd0] bg-[#ede7ff] text-[#4c1fb0]" : "border-[#cdbdf5] bg-white text-[#3d3555] hover:bg-[#f6f4fa]",
              focus,
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Ação destrutiva com confirmação em dois cliques, no visual do modal (vermelho; confirmação com o verbo da ação). */
export function ConfirmAction({ label, confirmLabel, icon, pending, onConfirm }: { label: string; confirmLabel: string; icon?: ReactNode; pending: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" disabled={pending} onClick={() => setAsking(true)} className={dangerAction}>
        {icon}
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label="Confirmar">
      <button
        type="button"
        onClick={() => {
          onConfirm();
          setAsking(false);
        }}
        className={cn("inline-flex h-11 cursor-pointer items-center rounded-full bg-danger px-4 text-[0.86rem] font-semibold text-white transition-colors hover:bg-danger-hover", focus)}
      >
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={ghostAction}>
        Voltar
      </button>
    </span>
  );
}

/**
 * Linha de uma lista do modal (próximas aulas, horários fixos): título, apoio e etiquetas à
 * esquerda; ações em texto à direita. `children` entra abaixo (notas, formulário).
 */
export function RowCard({ title, subtitle, chips, actions, dim = false, struck = false, children }: { title: string; subtitle: string; chips?: ReactNode; actions: ReactNode; dim?: boolean; struck?: boolean; children?: ReactNode }) {
  return (
    <li className="rounded-[14px] border border-[#e6e1f0] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(36,27,58,0.04)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={cn("min-w-0 flex-1 basis-[200px]", dim && "opacity-70")}>
          <p className={cn("text-[1rem] font-bold leading-tight text-[#241b3a]", struck && "line-through")}>{title}</p>
          <p className={cn("mt-1 text-[0.86rem] tabular-nums text-[#5a5370]", struck && "line-through")}>{subtitle}</p>
          {chips && <div className="mt-2 flex flex-wrap gap-1.5">{chips}</div>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-0.5">{actions}</div>
      </div>
      {children}
    </li>
  );
}

/**
 * Choque de horário: qualquer formulário do modal que receba `code: "conflict"` do servidor
 * pede ao modal para abrir o diálogo de conflito (em vez de mostrar um aviso comum).
 */
const ConflictContext = createContext<(message: string) => void>(() => {});
export const ConflictProvider = ConflictContext.Provider;

/** `onFail` para o `run` do useAction: trata o conflito e deixa os outros erros no aviso padrão. */
export function useConflictHandler() {
  const show = useContext(ConflictContext);
  return (result: { message: string; code?: string }) => {
    if (result.code !== "conflict") return false;
    show(result.message);
    return true;
  };
}
