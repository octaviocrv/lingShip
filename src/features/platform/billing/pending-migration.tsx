import { DatabaseZap } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { PageHeader } from "../components/ui";

/**
 * Mostrado enquanto a migração de mensalidades (supabase/migrations/20261130000000_mensalidades.sql)
 * não foi aplicada no banco: as tabelas de planos, pagamentos e recessos ainda não existem.
 */
export function BillingPendingMigration({ title = "Mensalidades" }: { title?: string }) {
  return (
    <>
      <PageHeader title={title} description="Planos, pagamentos e recessos de cada aluno." />
      <EmptyState
        icon={DatabaseZap}
        title="Falta aplicar a migração de mensalidades no banco"
        description="As telas estão prontas, mas as tabelas de planos, pagamentos e recessos ainda não existem no Supabase. Aplique supabase/migrations/20261130000000_mensalidades.sql para liberar esta área."
      />
    </>
  );
}
