import { Download, FileText, Inbox } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { listDeliveries } from "@/server/repositories/contents";
import { Card, CardHeader, Pill } from "../components/ui";
import { SubmissionReview } from "./content-editor";

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Entregas dos alunos numa atividade, com a devolutiva da professora. Usado na página e no modal de edição. */
export function DeliveriesCard({ deliveries }: { deliveries: Awaited<ReturnType<typeof listDeliveries>> }) {
  return (
    <section aria-labelledby="entregas">
      <Card>
        <CardHeader title={<span id="entregas">Entregas dos alunos</span>} icon={Inbox} action={<Pill tone="purple">{deliveries.length}</Pill>} />
        {deliveries.length === 0 ? (
          <EmptyState size="inline" title="Nenhuma entrega ainda" description="Quando um aluno entregar, a resposta aparece aqui." />
        ) : (
          <ul className="space-y-3">
            {deliveries.map((d) => (
              <li key={d.id} className="rounded-tile border border-hairline p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[0.92rem] font-semibold text-midnight">{d.studentName}</p>
                  <p className="text-[0.74rem] text-muted">{dateTime(d.submittedAt)}</p>
                </div>
                {d.body && <p className="mt-2 whitespace-pre-line text-[0.88rem] leading-relaxed text-ink">{d.body}</p>}
                <SubmissionReview id={d.id} feedback={d.feedback} />
                {d.fileUrl && (
                  <a href={d.fileUrl} className="mt-3 inline-flex items-center gap-2 rounded-tile bg-canvas px-3 py-2 text-[0.82rem] font-semibold text-purple hover:bg-surface">
                    <FileText aria-hidden className="size-4" />
                    {d.fileName ?? "Arquivo"}
                    <Download aria-hidden className="size-3.5" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
