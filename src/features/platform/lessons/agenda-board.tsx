"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Link2, MoreHorizontal, Video } from "lucide-react";
import { ErrorState, Notice } from "@/components/feedback";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/format";
import { hourLabel, localTime } from "@/lib/lessons";
import type { AgendaItem } from "@/server/repositories/lessons";
import { Avatar } from "../components/ui";
import { firstName, lessonState, shortDay, type AgendaDay, type LessonState } from "./agenda-summary";

/** foco visível padrão da tela: contorno de 3px */
const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

const actionBase = cn("inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[0.88rem] font-semibold transition-colors [&_svg]:size-4 [&_svg]:shrink-0", focus);
const actionFilled = cn(actionBase, "bg-[#5b2bd0] text-white hover:bg-[#4c1fb0]");
const actionOutline = cn(actionBase, "border-[1.5px] border-[#c2410c] bg-white text-[#9a3412] hover:bg-[#fff6ef]");

function Chip({ tone, children }: { tone: "amber" | "violet" | "neutral"; children: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[0.72rem] font-semibold",
        tone === "amber" && "bg-[#ffe8d6] text-[#8a2f0a]",
        tone === "violet" && "bg-[#dccffa] text-[#3b1590]",
        tone === "neutral" && "bg-[#ece8f5] text-[#5a5370]",
      )}
    >
      {children}
    </span>
  );
}

function supportText(item: AgendaItem, state: LessonState) {
  if (state.kind === "live") return { text: `Termina em ${state.minutesLeft} min`, strong: true };
  if (state.kind === "soon") return { text: `Começa em ${state.minutesToStart} min`, strong: true };
  if (state.kind === "ended") return { text: "Aula encerrada", strong: false };
  if (item.kind === "moved") return { text: "Aula remarcada", strong: false };
  if (item.kind === "extra") return { text: "Aula extra", strong: false };
  return { text: "Aula particular", strong: false };
}

function LessonRow({ item, now, onBlocked }: { item: AgendaItem; now: number; onBlocked: (item: AgendaItem) => void }) {
  const state = lessonState(item, now);
  const live = state.kind === "live";
  const cancelled = state.kind === "cancelled";
  const support = supportText(item, state);
  const details = routes.platform.teacher.schedule(item.studentId);

  const chip = live ? <Chip tone="violet">Em andamento</Chip> : cancelled ? <Chip tone="neutral">Cancelada</Chip> : state.kind !== "ended" && !item.joinHref ? <Chip tone="amber">Sem link</Chip> : null;
  const hasActions = !cancelled && state.kind !== "ended";

  /*
   * Layout responsivo pela largura do CARTÃO da agenda (container query), não da tela: com a lista
   * ao lado de um painel, o cartão fica estreito mesmo em telas grandes.
   *  - estreito: hora + menu, depois avatar + nome (com a etiqueta embaixo) e, por fim, os botões
   *    lado a lado, em largura total;
   *  - largo (cartão a partir de 50rem): tudo numa linha só.
   */
  return (
    <li
      className={cn(
        "grid grid-cols-[40px_minmax(0,1fr)_44px] items-center gap-x-3 gap-y-3 rounded-[14px] border px-4 py-3",
        "@[50rem]:grid-cols-[88px_40px_minmax(0,1fr)_auto_auto_44px] @[50rem]:gap-x-4",
        live ? "border-[#cdbdf5] bg-[#f1ebff]" : "border-[#ece8f5] bg-[#f8f6fc]",
      )}
    >
      <span className="col-span-2 col-start-1 row-start-1 text-[0.92rem] font-semibold text-[#241b3a] tabular-nums @[50rem]:col-span-1 @[50rem]:col-start-1">
        {hourLabel(localTime(item.start))} – {hourLabel(localTime(item.end))}
      </span>

      <span className="col-start-1 row-start-2 @[50rem]:col-start-2 @[50rem]:row-start-1">
        {item.studentPhoto ? (
          <Avatar src={item.studentPhoto} alt="" className="ring-0" />
        ) : (
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e4dcfa] text-[0.74rem] font-bold text-[#3b1590]">
            {initialsOf(item.studentName)}
          </span>
        )}
      </span>

      <span className="col-span-2 col-start-2 row-start-2 min-w-0 @[50rem]:col-span-1 @[50rem]:col-start-3 @[50rem]:row-start-1">
        <span className={cn("block truncate text-[0.95rem] font-semibold", cancelled ? "text-[#5a5370] line-through" : "text-[#241b3a]")}>{item.studentName}</span>
        <span className={cn("block truncate text-[0.8rem]", support.strong ? "font-semibold text-[#4c1fb0]" : "text-[#5a5370]")}>{cancelled ? "Aula cancelada" : support.text}</span>
        {chip && <span className="mt-1.5 flex @[50rem]:hidden">{chip}</span>}
      </span>

      {chip && <span className="hidden @[50rem]:col-start-4 @[50rem]:row-start-1 @[50rem]:flex">{chip}</span>}

      {hasActions && (
        <div className="col-span-3 col-start-1 row-start-3 flex gap-2 [&>*]:flex-1 @[50rem]:col-span-1 @[50rem]:col-start-5 @[50rem]:row-start-1 @[50rem]:[&>*]:flex-none">
          {!item.joinHref && (
            <Link href={routes.platform.teacher.schedule(item.studentId, "link")} replace scroll={false} className={actionOutline}>
              <Link2 aria-hidden />
              Cadastrar link
              <span className="sr-only"> de {item.studentName}</span>
            </Link>
          )}
          {/* o botão roxo está sempre na linha; sem link cadastrado, o clique mostra o aviso padrão */}
          {item.joinHref ? (
            <a href={item.joinHref} target="_blank" rel="noopener noreferrer" className={actionFilled}>
              <Video aria-hidden />
              {live ? "Entrar na aula" : "Abrir link"}
              <span className="sr-only"> de {item.studentName} (abre em outra aba)</span>
            </a>
          ) : (
            <button type="button" onClick={() => onBlocked(item)} className={actionFilled}>
              <Video aria-hidden />
              {live ? "Entrar na aula" : "Abrir link"}
              <span className="sr-only"> de {item.studentName}</span>
            </button>
          )}
        </div>
      )}

      {/* TODO: virar menu com mais ações (remarcar, cancelar); por ora só abre os detalhes das aulas do aluno. */}
      <Link
        href={details}
        replace
        scroll={false}
        aria-haspopup="dialog"
        aria-label={`Detalhes das aulas de ${item.studentName}`}
        className={cn("col-start-3 row-start-1 grid size-11 place-items-center justify-self-end rounded-full text-[#5a5370] transition-colors hover:bg-[#ede7ff] hover:text-[#4c1fb0] @[50rem]:col-start-6", focus)}
      >
        <MoreHorizontal aria-hidden className="size-5" />
      </Link>
    </li>
  );
}

function DayGroup({ label, day, now, onBlocked }: { label: string; day: AgendaDay; now: number; onBlocked: (item: AgendaItem) => void }) {
  const count = day.items.filter((i) => i.kind !== "cancelled").length;
  return (
    <section aria-label={`${label}, ${shortDay(day.date)}`} className="mt-6 first:mt-5">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[0.74rem] font-bold uppercase tracking-[0.1em] text-[#4c1fb0]">
          {label} · {shortDay(day.date)}
        </h3>
        <span className="text-[0.8rem] text-[#5a5370]">{count === 1 ? "1 aula" : `${count} aulas`}</span>
      </div>
      {day.items.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-[#e6e1f0] px-4 py-5 text-[0.88rem] text-[#5a5370]">Nenhuma aula marcada.</p>
      ) : (
        <ul className="space-y-2">
          {day.items.map((item) => (
            <LessonRow key={`${item.studentId}-${item.key}`} item={item} now={now} onBlocked={onBlocked} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Agenda de hoje e amanhã. A lista chega do servidor; aqui só se calcula o estado relativo ao
 * horário atual (em andamento, começa em X min), atualizado a cada 30 segundos.
 */
export function AgendaBoard({ today, tomorrow, now: serverNow }: { today: AgendaDay; tomorrow: AgendaDay; now: number }) {
  const [now, setNow] = useState(serverNow);
  const [blocked, setBlocked] = useState<AgendaItem | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section id="agenda" aria-labelledby="agenda-titulo" className="@container rounded-[20px] border border-[#e6e1f0] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="agenda-titulo" className="text-[1.15rem] font-semibold text-[#241b3a]">Agenda</h2>
          <p className="mt-0.5 text-[0.82rem] text-[#5a5370]">Aulas particulares · horário de Brasília</p>
        </div>
        {/* TODO: ainda não existe a rota dos próximos 7 dias. */}
        <Link href="#" className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[0.86rem] font-semibold text-[#4c1fb0] hover:underline", focus)}>
          Ver os próximos 7 dias
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
      {blocked && (
        <Notice
          tone="error"
          title={messages.lesson.noLinkTitle}
          className="mt-5"
          action={
            <span className="flex flex-wrap items-center gap-x-4">
              <Link href={routes.platform.teacher.schedule(blocked.studentId, "link")} replace scroll={false} className={cn("inline-flex min-h-11 items-center font-semibold text-[#4c1fb0] hover:underline", focus)}>
                Cadastrar link agora
              </Link>
              <button type="button" onClick={() => setBlocked(null)} className={cn("inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#5a5370] hover:underline", focus)}>
                Fechar aviso
              </button>
            </span>
          }
        >
          {messages.lesson.noLink(firstName(blocked.studentName))}
        </Notice>
      )}
      <DayGroup label="Hoje" day={today} now={now} onBlocked={setBlocked} />
      <DayGroup label="Amanhã" day={tomorrow} now={now} onBlocked={setBlocked} />
    </section>
  );
}

/**
 * Erro só no bloco da agenda: o resto da Visão geral continua funcionando. "Tentar novamente"
 * pede os dados de novo ao servidor (refresh da página atual) e mostra o carregando no botão.
 */
export function AgendaError() {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  return (
    <section id="agenda" aria-labelledby="agenda-titulo" className="rounded-[20px] border border-[#e6e1f0] bg-white p-6">
      <h2 id="agenda-titulo" className="text-[1.15rem] font-semibold text-[#241b3a]">Agenda</h2>
      <p className="mt-0.5 text-[0.82rem] text-[#5a5370]">Aulas particulares</p>
      <ErrorState
        size="inline"
        className="mt-5"
        title={messages.lesson.agendaFailedTitle}
        description={messages.lesson.agendaFailed}
        retrying={retrying}
        onRetry={() => startRetry(() => router.refresh())}
      />
    </section>
  );
}
