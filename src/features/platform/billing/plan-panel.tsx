import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFinance } from "@/server/auth/finance";
import { getStudentPhotos } from "@/server/repositories/student-photos";
import { routes } from "@/config/routes";
import { brl, dateBR, initialsOf } from "@/lib/format";
import { monthName, monthStart } from "@/lib/billing";
import { Avatar, Card, CardHeader, PageHeader, BtnLink } from "../components/ui";
import { inputClass } from "../components/form-styles";
import { FinanceForm } from "./finance-form";
import { saveCondition } from "./version-actions";

export async function PlanPanel({studentId,month}:{studentId:string;month:string}) {
  const db=await requireFinance();
  const photos = await getStudentPhotos([studentId]).catch(() => ({} as Record<string, string>));
  const [student,versions,payments,rates,revisions]=await Promise.all([
    db.from("students").select("full_name").eq("id",studentId).maybeSingle(),
    db.from("student_plans").select("*").eq("student_id",studentId).order("effective_month",{ascending:false}).order("version_id",{ascending:false}),
    db.from("payments").select("id,ref_month,amount_due,amount_paid,paid_on").eq("student_id",studentId).order("ref_month",{ascending:false}),
    db.from("financial_rates").select("label,archived").lte("since_month",monthStart(month)).order("since_month",{ascending:false}).order("id",{ascending:false}),
    db.from("payment_revisions").select("*").eq("student_id",studentId).order("revision_id",{ascending:false})
  ]);
  if([student,versions,payments,rates,revisions].some(r=>r.error)) throw new Error("Falha ao carregar as condições.");
  if(!student.data) notFound();
  const latest=versions.data?.find(v=>v.effective_month<=monthStart(month));
  const plan=latest?.inactive ? null : latest;
  const labels=new Map<string,boolean>();
  for(const r of rates.data??[]) if(!labels.has(r.label)) labels.set(r.label,r.archived);
  return <div className="space-y-5">
    <Link className="font-semibold text-purple" href={routes.platform.management.finance+"?mes="+month}>← Fechamento de {monthName(month)}</Link>
    <PageHeader title={<span className="flex items-center gap-3"><Avatar src={photos[studentId]} initials={initialsOf(student.data.full_name)} alt={photos[studentId] ? student.data.full_name : undefined} />{student.data.full_name}</span>} description="Condições individuais e recebimentos" actions={<BtnLink variant="secondary" href={routes.platform.management.student(studentId)}>Ver cadastro</BtnLink>}/>
    <Card><CardHeader title="Condição individual" description="Informe a primeira competência da alteração. O desconto é mensal e já entra no valor previsto."/>
      <FinanceForm key={String(latest?.version_id??"new")+month} action={saveCondition} submit="Salvar condição" end={plan?"Encerrar condição":undefined}>
        <input type="hidden" name="student" value={studentId}/>
        <label>Vigente a partir de<input name="month" type="month" required defaultValue={month} className={inputClass}/></label>
        <label>Modalidade ou nome do plano (opcional)<input name="label" maxLength={100} list="rates" defaultValue={plan?.plan_label??""} className={inputClass}/></label>
        <datalist id="rates">{[...labels].filter(([,archived])=>!archived).map(([label])=><option key={label}>{label}</option>)}</datalist>
        <label>Mensalidade antes do desconto (R$)<input name="amount" type="number" min="0" step=".01" required defaultValue={plan?Number(plan.monthly_fee)+Number(plan.discount):""} className={inputClass}/></label>
        <label>Desconto mensal (R$)<input name="discount" type="number" min="0" step=".01" required defaultValue={plan?.discount??0} className={inputClass}/></label>
        <label>Aulas por semana<input name="weekly" type="number" min="1" max="7" required defaultValue={plan?.weekly_lessons} className={inputClass}/></label>
        <label>Aulas mensais de referência<input name="lessons" type="number" min="1" max="40" required defaultValue={plan?.lessons_per_month} className={inputClass}/></label>
        <label>Início do contrato (opcional)<input name="start" type="date" defaultValue={plan?.contract_start??""} className={inputClass}/></label>
        <label>Fim do contrato (opcional)<input name="end" type="date" defaultValue={plan?.contract_end??""} className={inputClass}/></label>
        <label>Dia do vencimento (opcional)<input name="due" type="number" min="1" max="28" defaultValue={plan?.due_day??""} className={inputClass}/></label>
        <label>Condições combinadas (opcional)<input name="note" maxLength={500} defaultValue={plan?.note??""} className={inputClass}/></label>
      </FinanceForm></Card>
    <Card><CardHeader title="Histórico de condições"/>
      {versions.data?.length ? versions.data.map(v=><p className="border-b border-hairline py-2 text-sm" key={v.version_id}>{monthName(v.effective_month.slice(0,7))} · {v.inactive?"Encerramento":brl(v.monthly_fee)} · {v.plan_label??"Modalidade a conferir"} · {v.weekly_lessons}x/semana{v.discount>0 && " · desconto de "+brl(v.discount)}{v.note && " · "+v.note}</p>) : <p>Nenhuma condição cadastrada.</p>}</Card>
    <Card><CardHeader title="Recebimentos por competência"/>
      {payments.data?.length ? payments.data.map(p=><p key={p.id} className="py-2 text-sm">{monthName(p.ref_month.slice(0,7))} · {p.paid_on?brl(p.amount_paid)+" em "+dateBR(p.paid_on):"A conferir"}</p>):<p>Nenhum recebimento registrado.</p>}
      {!!revisions.data?.length && <details className="mt-4"><summary className="cursor-pointer font-semibold">Lançamentos corrigidos ou desfeitos</summary>
        {revisions.data.map(r=><p key={r.revision_id} className="py-2 text-sm">{monthName(r.ref_month.slice(0,7))} · previsto {brl(r.previous_amount_due)} · {r.previous_paid_on?brl(r.previous_amount_paid)+" em "+dateBR(r.previous_paid_on):"Sem recebimento confirmado"}{r.previous_note && " · "+r.previous_note}</p>)}</details>}
    </Card>
  </div>;
}
