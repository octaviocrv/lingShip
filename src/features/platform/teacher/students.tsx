"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Download, FileClock, KeyRound, Plus, Receipt, RotateCcw, Search, Ticket, TrendingUp, UserPlus, Users, Wallet } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { brl, brlShort, dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { routes } from "@/config/routes";
import { studentStatusLabel, type StudentSummary } from "@/domain/types";
import { coupons as initialCoupons, orders } from "../content/teacher";
import { Avatar, Btn, Card, IconTile, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { NewStudentForm } from "./new-student-form";

const tabs = [
  { id: "alunos", label: "Alunos", icon: Users },
  { id: "pedidos", label: "Pedidos", icon: Receipt },
  { id: "cupons", label: "Cupons", icon: Ticket },
] as const;

type Tab = (typeof tabs)[number]["id"];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Baixa um CSV dos alunos: a base é da professora e precisa ser exportável quando ela quiser. */
function exportStudents(students: StudentSummary[], demo: boolean) {
  const header = ["Nome", "E-mail", "Status", "Tem acesso", "Encontros", "Produções", "Último encontro"];
  const lines = students.map((s) =>
    [s.fullName, s.email ?? "", studentStatusLabel[s.status], s.hasAccount ? "sim" : "não", s.sessions, s.productions, dateBR(s.lastSessionOn)]
      .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
      .join(";"),
  );
  const blob = new Blob([`﻿${[header.join(";"), ...lines].join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = demo ? "alunos-lingship-demonstracao.csv" : "alunos-lingship.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Alunos (dados reais do banco) e, só na demonstração, pedidos e cupons. Pagamentos ficam fora
 * do MVP (ver features/platform/pending/modules.ts), então com dados reais essas abas não existem.
 */
export function StudentsAndSales({ students, demo }: { students: StudentSummary[]; demo: boolean }) {
  const [tab, setTab] = useState<Tab>("alunos");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [coupons, setCoupons] = useState(initialCoupons);
  const closeForm = useCallback(() => setAdding(false), []);

  const visibleTabs = demo ? tabs : tabs.filter((t) => t.id === "alunos");
  const paid = orders.filter((o) => o.status === "pago");
  const revenue = paid.reduce((a, o) => a + o.value, 0);

  const filtered = students.filter((s) => !query || `${s.fullName} ${s.email ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const active = students.filter((s) => s.status === "active").length;
  const withAccess = students.filter((s) => s.hasAccount).length;
  const withDrafts = students.filter((s) => s.drafts > 0).length;

  return (
    <>
      <PageHeader
        title={demo ? "Alunos e vendas" : "Alunos"}
        description="Quem estuda com você e o que está registrado de cada um. Seus dados, exportáveis quando quiser."
        actions={
          <>
            <Btn variant="secondary" onClick={() => exportStudents(students, demo)} disabled={students.length === 0}>
              <Download aria-hidden />
              Exportar alunos (CSV)
            </Btn>
            {!demo && (
              <Btn onClick={() => setAdding(true)}>
                <UserPlus aria-hidden />
                Novo aluno
              </Btn>
            )}
          </>
        }
      />

      {adding && !demo && <NewStudentForm onDone={closeForm} />}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Mini icon={Users} tone="purple" label="Alunos ativos" value={String(active)} />
        {demo ? (
          <>
            <Mini icon={Wallet} tone="success" label="Receita da semana" value={brlShort(revenue)} />
            <Mini icon={TrendingUp} tone="orange" label="Ticket médio" value={brl(revenue / paid.length)} />
            <Mini icon={RotateCcw} tone="coral" label="Reembolsos no mês" value="1" />
          </>
        ) : (
          <>
            <Mini icon={KeyRound} tone="success" label="Com acesso à plataforma" value={String(withAccess)} />
            <Mini icon={Plus} tone="orange" label="Aguardando convite" value={String(students.length - withAccess)} />
            <Mini icon={FileClock} tone="coral" label="Com conteúdo a publicar" value={String(withDrafts)} />
          </>
        )}
      </div>

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Seções" className="inline-flex rounded-full bg-canvas p-1">
            {visibleTabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.82rem] font-semibold transition-colors",
                    tab === t.id ? "bg-card text-purple shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
          {tab === "alunos" && (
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
          )}
          {tab === "cupons" && (
            <Btn
              size="sm"
              onClick={() =>
                setCoupons((prev) => [
                  { code: `NOVO${prev.length + 1}`, discount: "10%", applies: "Assinatura", uses: 0, until: "31/01/2027", active: true },
                  ...prev,
                ])
              }
            >
              <Plus aria-hidden />
              Criar cupom
            </Btn>
          )}
        </div>

        {tab === "alunos" &&
          (students.length === 0 ? (
            <EmptyState size="inline" icon={Users} title={messages.empty.students.title} description={messages.empty.students.description} />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Aluno</Th>
                  <Th>Acesso</Th>
                  <Th className="text-right">Encontros</Th>
                  <Th className="text-right">Produções</Th>
                  <Th>Último encontro</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-snow/60">
                    <Td>
                      <span className="flex items-center gap-3">
                        <Avatar initials={initialsOf(s.fullName)} size="sm" />
                        <span>
                          {demo ? (
                            <span className="block font-semibold text-midnight">{s.fullName}</span>
                          ) : (
                            <Link
                              href={routes.platform.teacher.student(s.id)}
                              className="block rounded font-semibold text-midnight underline-offset-4 hover:text-purple hover:underline focus-visible:outline-2 focus-visible:outline-purple"
                            >
                              {s.fullName}
                            </Link>
                          )}
                          <span className="block text-[0.74rem] text-muted">{s.email ?? "sem e-mail cadastrado"}</span>
                        </span>
                      </span>
                    </Td>
                    <Td>
                      {s.hasAccount ? (
                        <Pill tone="success" icon={KeyRound}>
                          Tem acesso
                        </Pill>
                      ) : (
                        <Pill>Sem conta</Pill>
                      )}
                      {s.drafts > 0 && (
                        <Pill tone="warning" icon={FileClock} className="ml-1.5">
                          {s.drafts} a publicar
                        </Pill>
                      )}
                    </Td>
                    <Td className="text-right tabular-nums">{s.sessions}</Td>
                    <Td className="text-right tabular-nums">{s.productions}</Td>
                    <Td className="text-muted">{dateBR(s.lastSessionOn)}</Td>
                    <Td>
                      {s.status === "active" ? (
                        <Pill tone="success" icon={CheckCircle2}>
                          {studentStatusLabel.active}
                        </Pill>
                      ) : (
                        <Pill icon={Clock}>{studentStatusLabel[s.status]}</Pill>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ))}

        {tab === "pedidos" && demo && (
          <Table>
            <thead>
              <tr>
                <Th>Pedido</Th>
                <Th>Aluno</Th>
                <Th>Item</Th>
                <Th>Pagamento</Th>
                <Th>Data</Th>
                <Th className="text-right">Valor</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-snow/60">
                  <Td className="font-medium text-midnight">{o.id}</Td>
                  <Td>{o.name}</Td>
                  <Td className="max-w-[280px] truncate">{o.item}</Td>
                  <Td className="text-muted">{o.method}</Td>
                  <Td className="text-muted">{o.date}</Td>
                  <Td className="text-right font-semibold tabular-nums text-midnight">{brl(o.value)}</Td>
                  <Td>
                    {o.status === "pago" ? (
                      <Pill tone="success" icon={CheckCircle2}>
                        Pago
                      </Pill>
                    ) : o.status === "pendente" ? (
                      <Pill tone="warning" icon={Clock}>
                        Pendente
                      </Pill>
                    ) : (
                      <Pill icon={RotateCcw}>Reembolsado</Pill>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {tab === "cupons" && demo && (
          <Table>
            <thead>
              <tr>
                <Th>Código</Th>
                <Th>Desconto</Th>
                <Th>Vale para</Th>
                <Th className="text-right">Usos</Th>
                <Th>Validade</Th>
                <Th>Ativo</Th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c, i) => (
                <tr key={c.code} className="transition-colors hover:bg-snow/60">
                  <Td>
                    <span className="rounded-md bg-canvas px-2 py-1 font-mono text-[0.8rem] font-semibold text-midnight">{c.code}</span>
                  </Td>
                  <Td className="font-semibold text-midnight">{c.discount}</Td>
                  <Td>{c.applies}</Td>
                  <Td className="text-right tabular-nums">{c.uses}</Td>
                  <Td className="text-muted">{c.until}</Td>
                  <Td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={c.active}
                      aria-label={`Cupom ${c.code} ativo`}
                      onClick={() => setCoupons((prev) => prev.map((x, k) => (k === i ? { ...x, active: !x.active } : x)))}
                      className={cn("relative h-6 w-10 cursor-pointer rounded-full transition-colors", c.active ? "bg-purple" : "bg-hairline")}
                    >
                      <span className={cn("absolute left-1 top-1 size-4 rounded-full bg-card shadow transition-transform", c.active && "translate-x-4")} />
                    </button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

function Mini({ icon, tone, label, value }: { icon: typeof Users; tone: "purple" | "success" | "orange" | "coral"; label: string; value: string }) {
  return (
    <Card as="div" className="flex items-center gap-4 lg:p-5">
      <IconTile icon={icon} tone={tone} size="lg" />
      <div>
        <p className="text-[0.8rem] text-muted">{label}</p>
        <p className="text-[1.4rem] font-semibold tabular-nums text-midnight">{value}</p>
      </div>
    </Card>
  );
}
