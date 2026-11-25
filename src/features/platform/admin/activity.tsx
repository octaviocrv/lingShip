import { Activity } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { ago, dateTimeBR } from "@/lib/format";
import type { AuditEvent } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { actionLabel, entityLabel } from "./labels";

const tone = { INSERT: "success", UPDATE: "purple", DELETE: "warning" } as const;

/** Histórico técnico: quem alterou dados e quando. Não mede o que o aluno estudou ou assistiu. */
export function AdminActivityView({ events, limit }: { events: AuditEvent[]; limit: number }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Histórico de auditoria"
        description="Registro técnico de alterações feitas pela professora ou pelo sistema. Não é um histórico do que o aluno estudou, assistiu ou fez na plataforma."
      />
      <Card>
        <CardHeader title={`Últimos ${events.length} eventos`} icon={Activity} description={events.length >= limit ? `Mostrando os ${limit} mais recentes.` : undefined} />
        {events.length === 0 ? (
          <EmptyState size="inline" icon={Activity} title={messages.empty.activity.title} description={messages.empty.activity.description} />
        ) : (
          <Table className="[&_table]:min-w-[760px]">
            <thead>
              <tr>
                <Th>Quando</Th>
                <Th>Ação</Th>
                <Th>Quem fez</Th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="hover:bg-snow/60">
                  <Td className="whitespace-nowrap tabular-nums text-muted">
                    {dateTimeBR(e.at)}
                    <span className="block text-[0.72rem]">{ago(e.at)}</span>
                  </Td>
                  <Td>
                    <Pill tone={tone[e.action]}>{actionLabel[e.action]}</Pill>{" "}
                    <span className="text-midnight">
                      {entityLabel[e.entity] ?? e.entity}
                      {e.student_name ? ` de ${e.student_name}` : ""}
                    </span>
                  </Td>
                  <Td className="text-muted">
                    {e.actor_name}
                    {e.actor_email ? <span className="block text-[0.72rem]">{e.actor_email}</span> : null}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="mt-4 text-[0.76rem] leading-relaxed text-muted">
          Cobertura atual: cadastros, encontros, observações privadas e consentimentos. Produções e materiais ainda não geram registro de auditoria; “Sistema / importação” indica cargas feitas direto no banco.
        </p>
      </Card>
    </div>
  );
}
