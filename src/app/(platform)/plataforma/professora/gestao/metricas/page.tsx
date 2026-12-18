import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CircleDollarSign, GraduationCap, Users } from "lucide-react";
import { routes } from "@/config/routes";
import { Card, PageHeader, StatCard } from "@/features/platform/components/ui";
import { brl, int } from "@/lib/format";
import { currentMonth, monthName } from "@/lib/billing";
import { requireRole } from "@/server/auth/session";
import { hasFinanceAccess } from "@/server/auth/finance";
import { getAdminOverview } from "@/server/repositories/admin";
import { getBilling } from "@/server/repositories/billing";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Métricas · Professora" };

export default async function Page() {
  await requireRole("teacher");
  const supabase = await createClient();
  const [overview, canManageFinance, courses, lessons] = await Promise.all([
    getAdminOverview(),
    hasFinanceAccess(),
    supabase.from("courses").select("id", { count: "exact", head: true }),
    supabase.from("lessons").select("id", { count: "exact", head: true }),
  ]);
  if (courses.error || lessons.error) throw new Error("Não foi possível carregar as métricas de cursos.");
  const month = currentMonth();
  const billing = canManageFinance ? await getBilling(month) : null;
  const hasFinancialRecords = billing?.rows.some((row) => row.plan || row.payment) ?? false;
  return (
    <>
      <PageHeader title="Métricas" description="Cursos, alunos e resultados financeiros da plataforma." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpen} label="Cursos" value={int(courses.count ?? 0)} />
        <StatCard icon={GraduationCap} label="Aulas de curso" value={int(lessons.count ?? 0)} />
        <StatCard icon={Users} label="Alunos ativos" value={int(overview.students.active)} hint={`${overview.students.total} cadastrados`} />
        <StatCard icon={CircleDollarSign} label="Recebido no mês" value={billing && !billing.pendingMigration ? brl(billing.summary.received) : "Indisponível"} />
      </div>
      <Card className="mt-6">
        <h2 className="font-serif text-xl font-semibold text-midnight">Financeiro · {monthName(month)}</h2>
        {billing && !billing.pendingMigration ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div><p className="text-sm text-muted">Previsto</p><p className="mt-1 text-xl font-semibold text-midnight">{hasFinancialRecords ? brl(billing.summary.expected) : "Sem registros"}</p></div>
            <div><p className="text-sm text-muted">Recebido</p><p className="mt-1 text-xl font-semibold text-midnight">{brl(billing.summary.received)}</p></div>
            <div><p className="text-sm text-muted">Pendências</p><p className="mt-1 text-xl font-semibold text-midnight">{int(billing.summary.open)}</p></div>
          </div>
        ) : <p className="mt-3 text-sm text-muted">Os dados financeiros não estão disponíveis para esta conta.</p>}
        <Link href={routes.platform.management.finance} className="mt-5 inline-block text-sm font-semibold text-purple hover:underline">Ver financeiro completo →</Link>
      </Card>
    </>
  );
}
