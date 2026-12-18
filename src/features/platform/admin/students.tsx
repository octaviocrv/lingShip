"use client";

import { useState, useTransition } from "react";
import { KeyRound, Search, ShieldCheck } from "lucide-react";
import { ActionFeedback, EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { studentStatusLabel } from "@/domain/types";
import { ago, dateBR, initialsOf } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { PlanTier } from "@/config/plan-tiers";
import type { AdminStudent } from "@/server/repositories/admin";
import type { StudentTiers } from "@/server/repositories/tiers";
import { TierPill } from "../components/tier-pill";
import { Modal } from "../components/modal";
import { Avatar, Btn, Card, DetailsButton, PageHeader, Pill, SearchField, Table, Td, Th } from "../components/ui";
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

/** Visão de cadastros para a professora: contagens e estado do cadastro. */
export function AdminStudentsView({ students, tiers = {}, photos = {} }: { students: AdminStudent[]; tiers?: StudentTiers; photos?: Record<string, string> }) {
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
      <PageHeader title="Cadastros e acessos" description="Consulte os dados dos alunos e gerencie o acesso à plataforma." />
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
          <SearchField label="Buscar aluno" placeholder="Buscar por nome ou e-mail" value={query} onChange={setQuery} />
        </div>

        <Table className="[&_table]:min-w-[700px]">
          <thead>
            <tr>
              <Th>Aluno</Th>
              <Th>Categoria</Th>
              <Th>Acesso</Th>
              <Th>Último acesso</Th>
              <Th><span className="sr-only">Detalhes</span></Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              return (
                <tr key={s.id} className="transition-colors hover:bg-snow/60">
                  <Td>
                    <span className="flex items-center gap-3">
                      <Avatar src={photos[s.id]} initials={initialsOf(s.full_name)} alt={photos[s.id] ? s.full_name : undefined} size="sm" />
                      <span>
                        <span className="block font-semibold text-midnight">{s.full_name}</span>
                        <span className="text-[0.74rem] text-muted">{studentStatusLabel[s.status]}{s.is_minor ? " · menor de idade" : ""}</span>
                      </span>
                    </span>
                  </Td>
                  <Td>{tiers[s.id] ? <TierPill tier={tiers[s.id]} /> : <span className="text-muted">Sem categoria</span>}</Td>
                  <Td>
                    {s.has_account ? <Pill tone="success">Tem conta</Pill> : <Pill>Sem conta</Pill>}
                  </Td>
                  <Td className="text-muted">{s.has_account && s.last_sign_in_at ? `${dateBR(s.last_sign_in_at)} · ${ago(s.last_sign_in_at)}` : "Nunca entrou"}</Td>
                  <Td>
                    <DetailsButton aria-haspopup="dialog" aria-label={`Ver detalhes de ${s.full_name}`} onClick={() => setSelected(s)} />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {rows.length === 0 && <EmptyState size="inline" icon={Search} title={messages.empty.studentsFilter.title} description={messages.empty.studentsFilter.description} />}
        <p className="mt-4 text-[0.76rem] text-muted">{rows.length} de {students.length} alunos.</p>
      </Card>
      {selected && <StudentAccessPanel student={selected} tier={tiers[selected.id] ?? null} onClose={() => setSelected(null)} />}
    </>
  );
}

function StudentAccessPanel({ student, tier, onClose }: { student: AdminStudent; tier: PlanTier | null; onClose: () => void }) {
  const access = student.has_account ? "Conta ativa" : "Sem conta criada";
  const profile = completeness(student);
  const accountTone = student.has_account ? "border-success/25 bg-success-soft/70" : "border-warning/25 bg-warning-soft/65";
  const [pending, startTransition] = useTransition();
  const [inviteResult, setInviteResult] = useState<ActionState>(null);
  const invite = () => startTransition(async () => setInviteResult(await inviteStudentAction(student.id)));
  return (
    <Modal key={student.id} size="md" eyebrow="Acesso do aluno" title={student.full_name} description={student.email ?? "Sem e-mail cadastrado"} onClose={onClose}>
      <div className="space-y-5">
        {tier && <div><TierPill tier={tier} withFrequency /></div>}
        <section className={`rounded-tile border p-4 ${accountTone}`}>
          <div className="flex items-center gap-2 text-midnight"><KeyRound aria-hidden className="size-4 text-warning" /><h3 className="font-semibold">Status da conta</h3></div>
          <p className="mt-3 text-[0.9rem] font-semibold text-ink">{access}</p>
          <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{student.has_account ? (student.last_sign_in_at ? `Último acesso: ${dateBR(student.last_sign_in_at)}.` : "A conta ainda não registrou entrada.") : "Para criar o acesso, o aluno precisa de e-mail e convite."}</p>
          {!student.has_account && <Btn size="sm" variant="dark" className="mt-3" disabled={!student.email} loading={pending} onClick={invite}>{pending ? "Enviando convite" : "Enviar convite"}</Btn>}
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
    </Modal>
  );
}
