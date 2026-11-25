"use client";

import { useState, useTransition } from "react";
import { KeyRound, Search, ShieldCheck, X } from "lucide-react";
import { ActionFeedback, EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { studentStatusLabel } from "@/domain/types";
import { ago, dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { AdminStudent } from "@/server/repositories/admin";
import { Card, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { completeness } from "./completeness";
import { inviteStudentAction } from "./actions";
import type { ActionState } from "@/domain/types";

const filters = [
  { id: "all", label: "Todos" },
  { id: "active", label: "Ativos" },
  { id: "no-account", label: "Sem conta" },
  { id: "incomplete", label: "Cadastro incompleto" },
] as const;
type Filter = (typeof filters)[number]["id"];

/** Visão dos alunos para a administração: contagens e estado do cadastro, sem conteúdo. */
export function AdminStudentsView({ students }: { students: AdminStudent[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminStudent | null>(null);

  const rows = students.filter((s) => {
    if (query && !`${s.full_name} ${s.email ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === "active") return s.status === "active";
    if (filter === "no-account") return !s.has_account;
    if (filter === "incomplete") return completeness(s).missing.length > 0;
    return true;
  });

  return (
    <>
      <PageHeader title="Alunos" description="Cadastros e acessos da plataforma. Clique em um aluno para consultar o acesso dele; o acompanhamento pedagógico fica com a professora." />
      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Filtros" className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "h-9 cursor-pointer rounded-full px-4 text-[0.8rem] font-semibold transition-colors",
                  filter === f.id ? "bg-midnight text-snow" : "bg-canvas text-ink hover:text-purple",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex h-10 w-full max-w-xs items-center gap-2.5 rounded-full border border-hairline bg-snow/60 px-4 focus-within:border-purple/40">
            <Search aria-hidden className="size-4 text-muted" />
            <span className="sr-only">Buscar aluno</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome ou e-mail"
              className="h-full min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none placeholder:text-muted/80"
            />
          </label>
        </div>

        <Table className="[&_table]:min-w-[700px]">
          <thead>
            <tr>
              <Th>Aluno</Th>
              <Th>Acesso</Th>
              <Th>Último acesso</Th>
              <Th>Detalhes</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              return (
                <tr key={s.id} className="transition-colors hover:bg-snow/60">
                  <Td>
                    <span className="block font-semibold text-midnight">{s.full_name}</span>
                    <span className="text-[0.74rem] text-muted">
                      {studentStatusLabel[s.status]}
                      {s.is_minor ? " · menor de idade" : ""}
                    </span>
                  </Td>
                  <Td>
                    {s.has_account ? <Pill tone="success">Tem conta</Pill> : <Pill>Sem conta</Pill>}
                  </Td>
                  <Td className="text-muted">{s.has_account && s.last_sign_in_at ? `${dateBR(s.last_sign_in_at)} · ${ago(s.last_sign_in_at)}` : "Nunca entrou"}</Td>
                  <Td>
                    <button type="button" onClick={() => setSelected(s)} className="cursor-pointer rounded-full bg-surface px-3 py-1.5 text-[0.76rem] font-semibold text-purple transition-colors hover:bg-lilac">Ver detalhes</button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {rows.length === 0 && <EmptyState size="inline" icon={Search} title={messages.empty.studentsFilter.title} description={messages.empty.studentsFilter.description} />}
        <p className="mt-4 text-[0.76rem] text-muted">{rows.length} de {students.length} alunos.</p>
      </Card>
      {selected && <StudentAccessPanel student={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function StudentAccessPanel({ student, onClose }: { student: AdminStudent; onClose: () => void }) {
  const access = student.has_account ? "Conta ativa" : "Sem conta criada";
  const profile = completeness(student);
  const accountTone = student.has_account ? "border-success/25 bg-success-soft/70" : "border-warning/25 bg-warning-soft/65";
  const [pending, startTransition] = useTransition();
  const [inviteResult, setInviteResult] = useState<ActionState>(null);
  const invite = () => startTransition(async () => setInviteResult(await inviteStudentAction(student.id)));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/45 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label={`Acesso de ${student.full_name}`} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="flex max-h-[calc(100svh-1.5rem)] w-full max-w-xl flex-col overflow-y-auto rounded-box bg-card p-5 shadow-card sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.76rem] font-semibold uppercase tracking-[0.1em] text-purple">Acesso do aluno</p>
            <h2 className="mt-1 font-serif text-[1.55rem] font-semibold text-midnight">{student.full_name}</h2>
            <p className="mt-1 text-[0.84rem] text-muted">{student.email ?? "Sem e-mail cadastrado"}</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 cursor-pointer place-items-center rounded-full bg-canvas text-ink hover:bg-surface" aria-label="Fechar painel"><X aria-hidden className="size-4" /></button>
        </div>

        <div className="mt-7 space-y-5">
          <section className={`rounded-tile border p-4 ${accountTone}`}>
            <div className="flex items-center gap-2 text-midnight"><KeyRound aria-hidden className="size-4 text-warning" /><h3 className="font-semibold">Status da conta</h3></div>
            <p className="mt-3 text-[0.9rem] font-semibold text-ink">{access}</p>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{student.has_account ? (student.last_sign_in_at ? `Último acesso: ${dateBR(student.last_sign_in_at)}.` : "A conta ainda não registrou entrada.") : "Para criar o acesso, o aluno precisa de e-mail e convite."}</p>
            {!student.has_account && <button type="button" disabled={!student.email || pending} onClick={invite} className="mt-3 cursor-pointer rounded-full bg-midnight px-3.5 py-2 text-[0.76rem] font-semibold text-snow disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Enviando convite" : "Enviar convite"}</button>}
            {inviteResult && <ActionFeedback state={inviteResult} className="mt-3" />}
          </section>

          <section className="rounded-tile border border-purple/20 bg-surface/70 p-4">
            <div className="flex items-center gap-2 text-midnight"><ShieldCheck aria-hidden className="size-4 text-purple" /><h3 className="font-semibold">Permissão atual</h3></div>
            <p className="mt-3 text-[0.9rem] font-semibold text-ink">Padrão de aluno</p>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">Pode entrar somente no próprio espaço e ver apenas o conteúdo publicado para ele. Não pode acessar dados de outros alunos nem funções de gestão.</p>
          </section>

          <section className="rounded-tile border border-hairline p-4">
            <h3 className="font-semibold text-midnight">Dados básicos do aluno</h3>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{profile.done} de {profile.total} preenchidos. Estes dados ajudam a organizar o cadastro e criar o acesso.</p>
            <ul className="mt-3 space-y-2 text-[0.82rem]">
              {profile.checks.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3">
                  <span className="text-ink">{item.label}</span>
                  <Pill tone={item.ok ? "success" : "warning"}>{item.ok ? "Preenchido" : "Pendente"}</Pill>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-tile border border-dashed border-orange/35 bg-orange/10 p-4">
            <h3 className="font-semibold text-orange-deep">Permissões especiais</h3>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">Ainda não há exceções por aluno. Quando essa regra for definida, os controles individuais ficarão aqui; até lá, todos seguem o padrão protegido acima.</p>
          </section>
        </div>
      </aside>
    </div>
  );
}
