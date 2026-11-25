/**
 * Prepara somente a área de conferência. Executar localmente na raiz da plataforma.
 * O SQL sai em supabase/seed/real, fora do Git. A confirmação acontece na interface.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const doc = readFileSync(resolve("docs/gestao-financeira-alunos.md"), "utf8");
const table = doc.split("## 3.")[1]?.split("### Conferências")[0];
if (!table) throw new Error("Tabela de referência ausente.");
const days: Record<string, number> = { Seg: 1, Ter: 2, Qua: 3, Qui: 4, Sex: 5 };
const rows = table.split("\n").filter(line => /^\| [^|]+ \| [12] \|/.test(line)).map(line => {
  const [source_name, weekly, lessons, fee, , times] = line.split("|").slice(1, 7).map(s => s.trim());
  return { source_name, weekly: Number(weekly), lessons: /^\d+$/.test(lessons) ? Number(lessons) : null,
    fee: /^\d+$/.test(fee) ? Number(fee) : null, discrepancy: "Conferir com o caderno e as divergências documentadas antes de vincular.",
    times: times.split("; ").map(slot => {
      const [day, time] = slot.split(" ");
      if (!days[day] || !/^\d{2}:\d{2}$/.test(time)) throw new Error("Horário de referência inválido.");
      return [days[day], time];
    })
  };
});
if (rows.length !== 19) throw new Error("Referência de novembro incompleta.");
const json = JSON.stringify(rows).replaceAll("'", "''");
const sql = `insert into public.finance_november_review(source_name,weekly,lessons,fee,times,discrepancy)
select * from jsonb_to_recordset('${json}'::jsonb)
as r(source_name text,weekly smallint,lessons smallint,fee numeric,times jsonb,discrepancy text)
on conflict (source_name) do nothing;
insert into public.finance_source_totals values ('2026-11-01',5272) on conflict do nothing;`;
writeFileSync(resolve("supabase/seed/real/mensalidades/previa-novembro.sql"), sql, "utf8");
console.log("Prévia preparada. Nenhum dado foi enviado ao banco.");
