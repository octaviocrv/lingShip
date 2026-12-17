"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Download, FileText, Search, UserPlus, Users } from "lucide-react";
import { EmptyState, Notice, useToast } from "@/components/feedback";
import { messages } from "@/config/messages";
import { ago, dateBR, initialsOf } from "@/lib/format";
import { cn } from "@/lib/cn";
import { routes } from "@/config/routes";
import { studentStatusLabel, type StudentSummary } from "@/domain/types";
import { Avatar, Btn, Card, IconTile, PageHeader, Pill, SearchField } from "../components/ui";
import { TierPill } from "../components/tier-pill";
import type { StudentTiers } from "@/server/repositories/tiers";
import { NewStudentForm } from "./new-student-form";

/** Guardada para quando o botão "Exportar acompanhamento" for liberado (hoje ele só avisa que não está implementado). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function exportStudents(students: StudentSummary[], tiers: StudentTiers) {
  const header = ["Nome", "Categoria", "Status", "Encontros", "Produções", "Último encontro"];
  const lines = students.map((s) => [s.fullName, tiers[s.id]?.name ?? "", studentStatusLabel[s.status], s.sessions, s.productions, dateBR(s.lastSessionOn)].map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"));
  const blob = new Blob([`﻿${[header.join(";"), ...lines].join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "alunos-lingship.csv";
  link.click();
  URL.revokeObjectURL(url);
}

/** Pendências de cada aluno (calculadas no servidor). Agenda e remarcação ficam só em Visão geral. */
export type StudentFollowUp = { pendingReviews: number };

/** Lista da professora: somente acompanhamento pedagógico; acesso e comercial ficam no admin. */
export function StudentsAndSales({ students, followUp = {}, tiers = {}, photos = {}, initialQuery = "", initialFilter = "all" }: { students: StudentSummary[]; followUp?: Record<string, StudentFollowUp>; tiers?: StudentTiers; photos?: Record<string, string>; initialQuery?: string; initialFilter?: "all" | "pending" | "ok" }) {
  const { toast } = useToast();
  const [query, setQuery] = useState(initialQuery);
  const [adding, setAdding] = useState(false);
  const closeForm = useCallback(() => setAdding(false), []);
  const pendingOf = (s: StudentSummary) => s.drafts + (followUp[s.id]?.pendingReviews ?? 0);
  const filters = [
    { id: "all", label: "Todos", count: students.length },
    { id: "pending", label: "Com pendência", count: students.filter((s) => pendingOf(s) > 0).length },
    { id: "ok", label: "Em dia", count: students.filter((s) => pendingOf(s) === 0).length },
  ] as const;
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>(initialFilter);
  useEffect(() => {
    const saved = sessionStorage.getItem("lingship:teacher:students:scroll");
    if (saved) {
      requestAnimationFrame(() => window.scrollTo(0, Number(saved)));
      sessionStorage.removeItem("lingship:teacher:students:scroll");
    }
  }, []);
  const updateListUrl = (nextQuery: string, nextFilter: typeof filter) => {
    const url = new URL(window.location.href);
    if (nextQuery.trim()) url.searchParams.set("q", nextQuery.trim());
    else url.searchParams.delete("q");
    if (nextFilter !== "all") url.searchParams.set("filtro", nextFilter);
    else url.searchParams.delete("filtro");
    window.history.replaceState(null, "", url.pathname + url.search);
  };
  const filtered = students
    .filter((s) => !query || s.fullName.toLowerCase().includes(query.toLowerCase()))
    .filter((s) => filter === "all" || (filter === "pending" ? pendingOf(s) > 0 : pendingOf(s) === 0));
  const active = students.filter((s) => s.status === "active").length;
  const withDrafts = students.filter((s) => s.drafts > 0).length;
  const cols = "grid grid-cols-[minmax(12rem,1.5fr)_5.5rem_5.5rem_minmax(8.5rem,1fr)_minmax(9rem,1fr)_5.5rem_9.5rem] items-center gap-x-6";

  return (
    <>
      <PageHeader title="Alunos" description="Encontros, produções, evolução e o que falta publicar." actions={<><Btn variant="secondary" onClick={() => toast({ tone: "info", title: messages.notImplemented.title, description: messages.notImplemented.description })}><Download aria-hidden />Exportar acompanhamento</Btn><Btn onClick={() => setAdding(true)}><UserPlus aria-hidden />Novo aluno</Btn></>} />
      {adding && <NewStudentForm onDone={closeForm} />}

      <Notice tone="info" className="mb-6" title="Como ler esta tela">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Ativos:</strong> alunos com cadastro em andamento.</li>
          <li><strong>A publicar:</strong> encontros, produções e outros registros em rascunho, ainda não visíveis ao aluno.</li>
          <li><strong>A corrigir:</strong> entregas dos alunos aguardando sua devolutiva.</li>
          <li><strong>Em dia:</strong> alunos sem pendências de publicação ou correção.</li>
          <li><strong>Agenda e horários:</strong> acesse a aba “Aulas”, em “Ver detalhes”, para consultar os horários e o link da aula.</li>
        </ul>
      </Notice>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Mini icon={Users} tone="purple" label="Alunos ativos" value={String(active)} />
        <Mini icon={FileText} tone="orange" label="Com conteúdo a publicar" value={String(withDrafts)} />
        <Mini icon={Users} tone="success" label="Alunos acompanhados" value={String(students.length)} />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div role="group" aria-label="Filtrar alunos" className="inline-flex rounded-full border border-hairline bg-card p-1">
          {filters.map((f) => {
            const on = filter === f.id;
            return (
              <button key={f.id} type="button" aria-pressed={on} onClick={() => { setFilter(f.id); updateListUrl(query, f.id); }}
                className={cn("inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5 text-[0.84rem] font-semibold transition-colors", on ? "bg-midnight text-snow" : "text-ink hover:text-purple")}>
                {f.label}
                <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.7rem] font-bold", on ? "bg-white/20 text-snow" : "bg-surface text-muted")}>{f.count}</span>
              </button>
            );
          })}
        </div>
        <SearchField label="Buscar aluno" placeholder="Buscar por nome" value={query} onChange={(value) => { setQuery(value); updateListUrl(value, filter); }} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState size="inline" icon={Search} title={messages.empty.studentsFilter.title} description={messages.empty.studentsFilter.description} />
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[64rem]">
            <div aria-hidden className={cn(cols, "border border-transparent px-5 pb-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] text-[#5a5370]")}>
              <span>Aluno</span><span className="pl-[0.1em] text-center">Encontros</span><span className="pl-[0.1em] text-center">Produções</span>
              <span className="pl-[0.1em] text-center">Último encontro</span><span>Pendências</span><span>Status</span><span />
            </div>
            <ul className="space-y-2.5">
              {filtered.map((s) => (
                <li key={s.id} className={cn(cols, "rounded-box border border-hairline bg-card px-5 py-3 text-[0.9rem] text-[#241b3a] transition-colors hover:bg-snow/60")}>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar src={photos[s.id]} initials={initialsOf(s.fullName)} alt={photos[s.id] ? s.fullName : undefined} size="sm" />
                    <span className="min-w-0">
                      <strong className="block truncate text-[0.98rem] font-semibold text-[#241b3a]">{s.fullName}</strong>
                      <span className="mt-1 block">{tiers[s.id] ? <TierPill tier={tiers[s.id]} /> : <span className="text-[0.8rem] text-[#5a5370]">Sem categoria</span>}</span>
                    </span>
                  </span>
                  <span className="text-center tabular-nums">{s.sessions}</span>
                  <span className="text-center tabular-nums">{s.productions}</span>
                  <span className="text-center">
                    {s.lastSessionOn ? (
                      <>
                        <span className="block">{dateBR(s.lastSessionOn)}</span>
                        <span className="block text-[0.74rem] text-[#5a5370]">{ago(s.lastSessionOn)}</span>
                      </>
                    ) : <span className="text-[#5a5370]">Sem data</span>}
                  </span>
                  <Pending drafts={s.drafts} reviews={followUp[s.id]?.pendingReviews ?? 0} />
                  <span className={cn("inline-flex items-center gap-1.5 text-[0.84rem] font-semibold", s.status === "active" ? "text-[#166534]" : "text-[#5a5370]")}>
                    <span aria-hidden className={cn("size-1.5 rounded-full", s.status === "active" ? "bg-[#16a34a]" : "bg-[#8f84ab]")} />
                    {studentStatusLabel[s.status]}
                  </span>
                  <span className="flex justify-end">
                    <Link id={`detalhes-${s.id}`} aria-label={`Ver detalhes de ${s.fullName}`} href={routes.platform.teacher.studentDetails(s.id)}
                      onClick={() => {
                        sessionStorage.setItem("lingship:teacher:students:return", window.location.pathname + window.location.search);
                        sessionStorage.setItem("lingship:teacher:students:scroll", String(window.scrollY));
                      }}
                      className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-[#ede7ff] px-5 text-[0.84rem] font-bold text-[#4c1fb0] outline-none transition-colors hover:bg-[#5b2bd0] hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]">
                      Ver detalhes
                      <ChevronRight aria-hidden className="size-4" />
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[0.8rem] text-[#5a5370]">Mostrando {filtered.length} de {students.length} alunos</p>
          </div>
        </div>
      )}
    </>
  );
}

function Pending({ drafts, reviews }: { drafts: number; reviews: number }) {
  if (!drafts && !reviews) return <span className="flex"><Pill tone="success" icon={Check}>Em dia</Pill></span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {drafts > 0 && <Pill tone="warning">{drafts} a publicar</Pill>}
      {reviews > 0 && <Pill tone="orange">{reviews} a corrigir</Pill>}
    </span>
  );
}

function Mini({ icon, tone, label, value }: { icon: typeof Users; tone: "purple" | "success" | "orange"; label: string; value: string }) {
  const alert = tone === "orange";
  const body = (
    <>
      <IconTile icon={icon} tone={tone} size="lg" />
      <div>
        <p className={cn("text-[0.8rem] font-semibold", alert ? "text-[#9a3412]" : "text-[#5a5370]")}>{label}</p>
        <p className={cn("text-[2rem] font-bold leading-none tabular-nums", alert ? "text-[#9a3412]" : "text-[#241b3a]")}>{value}</p>
      </div>
    </>
  );
  if (alert) return <div className="flex items-center gap-4 rounded-box border border-[#f1c7a6] bg-[#fff6ef] p-5">{body}</div>;
  return <Card as="div" className="flex items-center gap-4 lg:p-5">{body}</Card>;
}
