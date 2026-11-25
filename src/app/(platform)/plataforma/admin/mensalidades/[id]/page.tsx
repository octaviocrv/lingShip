import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { PlanPanel } from "@/features/platform/billing/plan-panel";
import { PageHeader } from "@/features/platform/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { getStudentBilling } from "@/server/repositories/billing";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Plano do aluno · Administração" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("id, full_name").eq("id", id).maybeSingle();
  if (!student) notFound();
  const billing = await getStudentBilling(id);
  return (
    <>
      <Link href={routes.platform.admin.billing} className="mb-4 inline-flex items-center gap-1.5 rounded-md text-[0.82rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Mensalidades
      </Link>
      <PageHeader title={student.full_name} description="Plano, valores e histórico de pagamentos." />
      <PlanPanel studentId={id} billing={billing} />
    </>
  );
}
