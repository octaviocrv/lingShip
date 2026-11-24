import type { ReactNode } from "react";
import { Hourglass } from "lucide-react";
import { isDemo } from "@/config/env";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { PageHeader } from "../components/ui";
import { pendingModules, type PendingModuleId } from "./modules";

/**
 * Envolve as telas que ainda dependem de dados de demonstração. Com dados reais ligados
 * (Supabase), o aluno e a professora NUNCA veem conteúdo fictício: aparece este aviso no lugar.
 * No modo demonstração a tela normal é mostrada.
 */
export function DemoOnly({ module, children }: { module: PendingModuleId; children: ReactNode }) {
  if (isDemo) return <>{children}</>;
  return <ModulePending module={module} />;
}

export function ModulePending({ module }: { module: PendingModuleId }) {
  const { title } = pendingModules[module];
  return (
    <>
      <PageHeader title={title} description="Esta área ainda está sendo preparada." />
      <EmptyState icon={Hourglass} title={messages.empty.module.title} description={messages.empty.module.description} />
    </>
  );
}
