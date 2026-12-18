import Link from "next/link";
import { requireFinance } from "@/server/auth/finance";
import { routes } from "@/config/routes";
import { brl } from "@/lib/format";
import { Card } from "../components/ui";
import { inputClass } from "../components/form-styles";
import { FinanceForm } from "./finance-form";
import { saveRate } from "./version-actions";
import { ReviewRow } from "./review-row";

export async function ReferencePanel({month}:{month:string}) {
  const db = await requireFinance();
  const [rates, draft, students, slots, plans, source] = await Promise.all([
    db.from("financial_rates").select("*").order("since_month",{ascending:false}).order("id",{ascending:false}),
    db.from("finance_november_review").select("*").order("source_name"),
    db.from("students").select("id,full_name").order("full_name"),
    db.from("lesson_slots").select("student_id,weekday,start_time").eq("active",true),
    db.from("student_plans").select("student_id,monthly_fee,effective_month,inactive").order("effective_month",{ascending:false}).order("version_id",{ascending:false}),
    db.from("finance_source_totals").select("written_total").eq("ref_month","2026-11-01").maybeSingle(),
  ]);
  if ([rates,draft,students,slots,plans,source].some(r=>r.error)) throw new Error("Falha ao carregar referências financeiras.");
  const rows = draft.data ?? [];
  const novemberFees = new Map<string, number | null>();
  for (const plan of plans.data ?? []) {
    if (plan.effective_month <= "2026-11-01" && !novemberFees.has(plan.student_id)) {
      novemberFees.set(plan.student_id, plan.inactive ? null : Number(plan.monthly_fee));
    }
  }
  const options = (students.data ?? []).map(s=>({id:String(s.id),name:String(s.full_name),
    slots:(slots.data ?? []).filter(t=>t.student_id===s.id).map(t=>[t.weekday,String(t.start_time).slice(0,5)] as [number,string]),
    novemberFee: novemberFees.get(s.id) ?? null,
    condition:(plans.data ?? []).some(p=>p.student_id===s.id)}));
  const linked = rows.filter(row => row.confirmed_student);
  const total = rows.reduce((sum,row)=>sum+Number(row.fee ?? 0),0);
  return <div className="space-y-4">
    <Card><details><summary className="cursor-pointer font-semibold text-midnight">Conferir novembro de 2026 · {linked.length} de {rows.length} cadastros vinculados</summary>
      <p className="my-3 text-sm">Total transcrito de {brl(total)} em {rows.filter(r=>r.fee!==null).length} mensalidades. {source.data && <>O caderno indica {brl(source.data.written_total)}. Diferença de {brl(total-source.data.written_total)} a esclarecer.</>}</p>
      {linked.length < rows.length && <p className="mb-3 text-sm">Para cada cadastro pendente, confira os dados e confirme os campos que deseja importar.</p>}
      <Link className="text-sm font-semibold text-purple" href={routes.platform.teacher.students}>Abrir cadastros de alunos</Link>
      {rows.map(row=><ReviewRow key={row.source_name} row={{name:row.source_name,fee:row.fee,weekly:row.weekly,lessons:row.lessons,times:row.times,warning:row.discrepancy,confirmed:row.confirmed_student}} students={options}/>)}
    </details></Card>
    <Card><details><summary className="cursor-pointer font-semibold text-midnight">Tabela comercial e histórico de preços</summary>
      <p className="my-3 text-sm">Referência por aula. Os pagamentos são mensais. Cada alteração cria uma versão e preserva as condições individuais.</p>
      <ul className="divide-y divide-hairline">{rates.data?.map(r=><li key={r.id} className="flex justify-between gap-3 py-2 text-sm"><strong>{r.label}</strong><span>{r.since_month.slice(0,7)} · {r.archived?"Encerrado":brl(r.hourly)+" por aula"}</span></li>)}</ul>
      <FinanceForm action={saveRate} submit="Salvar referência" end="Encerrar referência"><label>Nome do plano<input className={inputClass} name="label" required maxLength={100} list="planos-comerciais"/></label>
        <datalist id="planos-comerciais">{Array.from(new Set(rates.data?.map(r=>String(r.label)))).map(name=><option key={name}>{name}</option>)}</datalist>
        <label>Vigente a partir de<input className={inputClass} type="month" name="month" required defaultValue={month}/></label>
        <label>Valor por aula (R$)<input className={inputClass} type="number" min="0" step=".01" name="rate" required/></label>
      </FinanceForm></details></Card>
  </div>;
}

