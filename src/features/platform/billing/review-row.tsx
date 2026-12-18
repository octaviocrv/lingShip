"use client";
import Link from "next/link";
import { routes } from "@/config/routes";
import { useState } from "react";
import { brl } from "@/lib/format";
import { inputClass } from "../components/form-styles";
import { confirmNovember } from "./version-actions";
import { FinanceForm } from "./finance-form";

type Times = [number,string][];
const timesText = (times:Times) => times.map(([d,t])=>["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"][d]+" "+t).join(" · ");
type Candidate = {id:string;name:string;condition:boolean;novemberFee:number|null;slots:Times};
type Row = {name:string;fee:number|null;weekly:number;lessons:number|null;times:Times;warning:string|null;confirmed:string|null};
export function ReviewRow({row,students}:{row:Row;students:Candidate[]}) {
  const [id,setId] = useState("");
  const student = students.find(s=>s.id===id);
  const linked = students.find(s => s.id === row.confirmed);
  return <details className="mt-3 rounded-tile border border-hairline p-3">
    <summary className="cursor-pointer text-sm font-semibold">{row.name} · {row.fee===null?"Valor a conferir":brl(row.fee)}{row.warning ? " · Divergência na fonte" : ""}</summary>
    <p className="mt-2 text-sm"><strong>Referência do caderno</strong> · {row.weekly}x por semana · {row.lessons??"Quantidade a conferir"} aulas de referência · {timesText(row.times)}</p>
    {row.warning && <p className="mt-2 text-sm text-orange-deep">{row.warning}</p>}
    {row.confirmed ? <div className="mt-2 space-y-2 text-sm"><div className="rounded-tile bg-canvas p-3">
      <p className="font-semibold">Cadastro de {linked?.name}</p>
      <p>Condição de novembro · {linked?.novemberFee != null ? brl(linked.novemberFee) : "Sem valor cadastrado"}</p>
      <p>Horários fixos atuais · {timesText(linked?.slots ?? []) || "Sem horário cadastrado"}</p>
    </div><div className="flex gap-4 font-semibold text-purple"><Link href={routes.platform.management.billingStudent(row.confirmed)+"?mes=2026-11"}>Ajustar condição de novembro</Link><Link href={routes.platform.management.student(row.confirmed)}>Ver cadastro</Link></div></div> :
      <FinanceForm action={confirmNovember} submit="Confirmar campos selecionados">
        <input type="hidden" name="source" value={row.name}/>
        <label>Cadastro correspondente<select required className={inputClass} name="student" value={id} onChange={e=>setId(e.target.value)}>
          <option value="">Selecione após conferir</option>{students.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        {student && <div key={id} className="space-y-3 sm:col-span-2">
          <p className="text-sm">Cadastro atual · {student.condition?"Já possui condição financeira":"Sem condição financeira"} · {timesText(student.slots)||"Sem horário fixo"}</p>
          <label className="block"><input type="checkbox" name="condition" disabled={student.condition||row.fee===null}/> Importar mensalidade desde novembro de 2026</label>
          <label className="block"><input type="checkbox" name="schedule" disabled={!!student.slots.length}/> Cadastrar os horários semanais acima (60 minutos)</label>
          <label className="block">Início dos horários, se selecionados<input className={inputClass} type="date" name="anchor"/></label>
          <label className="block"><input type="checkbox" required name="confirmed"/> Conferi a identidade, os valores e os horários selecionados.</label>
        </div>}
      </FinanceForm>}
  </details>;
}

