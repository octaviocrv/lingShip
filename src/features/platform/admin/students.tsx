"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import { studentStatusLabel } from "@/domain/types";
import { ago, dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { AdminStudent } from "@/server/repositories/admin";
import { Card, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { completeness } from "./completeness";

const filters = [
  { id: "all", label: "Todos" },
  { id: "active", label: "Ativos" },
  { id: "no-account", label: "Sem conta" },
  { id: "drafts", label: "Com rascunho" },
  { id: "incomplete", label: "Cadastro incompleto" },
] as const;
type Filter = (typeof filters)[number]["id"];

/** Visão dos alunos para a administração: contagens e estado do cadastro, sem conteúdo. */
export function AdminStudentsView({ students }: { students: AdminStudent[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const rows = students.filter((s) => {
    if (query && !`${s.full_name} ${s.email ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === "active") return s.status === "active";
    if (filter === "no-account") return !s.has_account;
    if (filter === "drafts") return s.productions_published < s.productions || s.sessions_published < s.sessions;
    if (filter === "incomplete") return completeness(s).missing.length > 0;
    return true;
  });

  return (
    <>
      <PageHeader title="Alunos" description="Estado do cadastro, acesso e atividade de cada aluno. Contagens e datas apenas; o conteúdo fica com a professora." />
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

        <Table className="[&_table]:min-w-[860px]">
          <thead>
            <tr>
              <Th>Aluno</Th>
              <Th>Acesso</Th>
              <Th className="text-right">Encontros</Th>
              <Th className="text-right">Produções</Th>
              <Th>Último encontro</Th>
              <Th>Publicado</Th>
              <Th>Cadastro</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const c = completeness(s);
              const items = s.sessions + s.productions;
              const published = s.sessions_published + s.productions_published;
              return (
                <tr key={s.id} className="transition-colors hover:bg-snow/60">
                  <Td>
                    <Link href={routes.platform.admin.student(s.id)} className="block rounded font-semibold text-midnight underline-offset-4 hover:text-purple hover:underline">
                      {s.full_name}
                    </Link>
                    <span className="text-[0.74rem] text-muted">
                      {studentStatusLabel[s.status]}
                      {s.is_minor ? " · menor de idade" : ""}
                    </span>
                  </Td>
                  <Td>
                    {s.has_account ? <Pill tone="success">Tem conta</Pill> : <Pill>Sem conta</Pill>}
                    {s.has_account && <span className="mt-1 block text-[0.74rem] text-muted">Último acesso: {ago(s.last_sign_in_at)}</span>}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {s.sessions}
                    <span className="block text-[0.72rem] text-muted">{s.sessions_30d} em 30 dias</span>
                  </Td>
                  <Td className="text-right tabular-nums">{s.productions}</Td>
                  <Td className="text-muted">{s.last_session_on ? `${dateBR(s.last_session_on)} · ${ago(s.last_session_on)}` : "Nenhum"}</Td>
                  <Td className="tabular-nums">{items ? `${Math.round((published / items) * 100)}%` : "0%"}</Td>
                  <Td>
                    <Pill tone={c.missing.length === 0 ? "success" : "warning"}>{c.done} de {c.total}</Pill>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {rows.length === 0 && <EmptyState size="inline" icon={Search} title={messages.empty.studentsFilter.title} description={messages.empty.studentsFilter.description} />}
        <p className="mt-4 text-[0.76rem] text-muted">{rows.length} de {students.length} alunos.</p>
      </Card>
    </>
  );
}
