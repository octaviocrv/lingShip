"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Download, Eye, FileClock, Search, UserPlus, Users } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { dateBR } from "@/lib/format";
import { routes } from "@/config/routes";
import { studentStatusLabel, type StudentSummary } from "@/domain/types";
import { Avatar, Btn, Card, IconTile, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { NewStudentForm } from "./new-student-form";

const initialsOf = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");

function exportStudents(students: StudentSummary[]) {
  const header = ["Nome", "Status", "Encontros", "Produções", "Último encontro"];
  const lines = students.map((s) => [s.fullName, studentStatusLabel[s.status], s.sessions, s.productions, dateBR(s.lastSessionOn)].map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"));
  const blob = new Blob([`﻿${[header.join(";"), ...lines].join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "alunos-lingship.csv";
  link.click();
  URL.revokeObjectURL(url);
}

/** Próxima aula e pendências de cada aluno (calculadas no servidor). */
export type StudentFollowUp = { nextLessonAt: string | null; pendingReviews: number };

const nextLessonLabel = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "Sem aula marcada";

/** Lista da professora: somente acompanhamento pedagógico; acesso e comercial ficam no admin. */
export function StudentsAndSales({ students, followUp = {} }: { students: StudentSummary[]; followUp?: Record<string, StudentFollowUp> }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const closeForm = useCallback(() => setAdding(false), []);
  const filtered = students.filter((s) => !query || s.fullName.toLowerCase().includes(query.toLowerCase()));
  const active = students.filter((s) => s.status === "active").length;
  const withDrafts = students.filter((s) => s.drafts > 0).length;

  return (
    <>
      <PageHeader title="Alunos" description="Acompanhe encontros, produções, evolução e o que ainda precisa ser publicado." actions={<><Btn variant="secondary" onClick={() => exportStudents(students)} disabled={students.length === 0}><Download aria-hidden />Exportar acompanhamento</Btn><Btn onClick={() => setAdding(true)}><UserPlus aria-hidden />Novo aluno</Btn></>} />
      {adding && <NewStudentForm onDone={closeForm} />}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Mini icon={Users} tone="purple" label="Alunos ativos" value={String(active)} />
        <Mini icon={FileClock} tone="orange" label="Com conteúdo a publicar" value={String(withDrafts)} />
        <Mini icon={Users} tone="success" label="Alunos acompanhados" value={String(students.length)} />
      </div>
      <Card>
        <div className="mb-5 flex justify-end">
          <label className="flex h-10 w-full max-w-xs items-center gap-2.5 rounded-full border border-hairline bg-snow/60 px-4 focus-within:border-purple/40"><Search aria-hidden className="size-4 text-muted" /><span className="sr-only">Buscar aluno</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome" className="h-full min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none placeholder:text-muted/80" /></label>
        </div>
        {filtered.length === 0 ? (
          <EmptyState size="inline" icon={Search} title={messages.empty.studentsFilter.title} description={messages.empty.studentsFilter.description} />
        ) : (
          <Table>
            <thead><tr>
              <Th>Aluno</Th><Th className="text-right">Encontros</Th><Th className="text-right">Produções</Th>
              <Th>Último encontro</Th><Th>Próxima aula</Th><Th>Pendências</Th><Th>Status</Th><Th><span className="sr-only">Detalhes</span></Th>
            </tr></thead>
            <tbody>{filtered.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-snow/60">
                <Td><span className="flex items-center gap-3"><Avatar initials={initialsOf(s.fullName)} size="sm" /><strong className="font-semibold text-midnight">{s.fullName}</strong></span></Td>
                <Td className="text-right tabular-nums">{s.sessions}</Td>
                <Td className="text-right tabular-nums">{s.productions}</Td>
                <Td className="text-muted">{dateBR(s.lastSessionOn)}</Td>
                <Td className="whitespace-nowrap text-muted">{nextLessonLabel(followUp[s.id]?.nextLessonAt ?? null)}</Td>
                <Td><Pending drafts={s.drafts} reviews={followUp[s.id]?.pendingReviews ?? 0} /></Td>
                <Td>{s.status === "active" ? <Pill tone="success" icon={CheckCircle2}>{studentStatusLabel.active}</Pill> : <Pill icon={Clock}>{studentStatusLabel[s.status]}</Pill>}</Td>
                <Td className="text-right">
                  <Btn size="sm" variant="soft" id={`detalhes-${s.id}`} aria-haspopup="dialog" aria-label={`Ver detalhes de ${s.fullName}`}
                    onClick={() => router.replace(routes.platform.teacher.studentDetails(s.id), { scroll: false })}>
                    <Eye aria-hidden />Ver detalhes
                  </Btn>
                </Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

function Pending({ drafts, reviews }: { drafts: number; reviews: number }) {
  if (!drafts && !reviews) return <span className="text-muted">Em dia</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {drafts > 0 && <Pill tone="warning">{drafts} a publicar</Pill>}
      {reviews > 0 && <Pill tone="orange">{reviews} a corrigir</Pill>}
    </span>
  );
}

function Mini({ icon, tone, label, value }: { icon: typeof Users; tone: "purple" | "success" | "orange"; label: string; value: string }) {
  return <Card as="div" className="flex items-center gap-4 lg:p-5"><IconTile icon={icon} tone={tone} size="lg" /><div><p className="text-[0.8rem] text-muted">{label}</p><p className="text-[1.4rem] font-semibold tabular-nums text-midnight">{value}</p></div></Card>;
}
