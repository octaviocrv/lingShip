/**
 * Gera o SQL da carga inicial de mensalidades (planos, horários fixos, pagamentos do mês e
 * recessos) a partir de um JSON em supabase/seed/real/ (IGNORADO pelo Git: dados reais).
 *
 *   npx tsx scripts/mensalidades/gerar-sql.mts supabase/seed/real/mensalidades/<arquivo>.json
 *
 * Escreve `<arquivo>.sql` ao lado do JSON. Aplicar: SQL Editor do Supabase ou psql.
 * É idempotente e conservador:
 *   * aluno é encontrado pela `legacy_key`; aluno marcado `novo` é criado se não existir;
 *   * plano: insere ou atualiza (on conflict);
 *   * horários fixos: só entram para quem AINDA NÃO tem nenhum (não duplica o que a professora já cadastrou);
 *   * pagamento do mês: só entra se ainda não houver registro naquele mês;
 *   * recesso: só entra se não existir um período com as mesmas datas.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Day = "dom" | "seg" | "ter" | "qua" | "qui" | "sex" | "sab";
type Aluno = {
  key: string;
  nome: string;
  novo?: boolean;
  semana: number;
  aulasMes: number;
  mensalidade: number | null;
  pagoNoMes: boolean;
  horarios: [Day, string][];
  plano?: "monthly" | "quarterly" | "semiannual" | "annual";
  inicioContrato?: string;
  fimContrato?: string;
  valorDesde?: string;
};
type Carga = { mes: string; alunos: Aluno[]; recesso?: { startsOn: string; endsOn: string; label: string }[] };

const days: Record<Day, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
const lit = (v: string | null | undefined) => (v == null ? "null" : `$q$${v}$q$`);
const num = (v: number | null | undefined) => (v == null ? "null" : String(v));
const student = (key: string) => `(select id from public.students where legacy_key = ${lit(key)})`;

/** Primeira data >= 2026-11-02 (uma segunda) que cai no dia da semana: âncora da repetição semanal. */
function anchor(weekday: number) {
  const d = new Date(Date.UTC(2026, 10, 2 + ((weekday - 1 + 7) % 7)));
  return d.toISOString().slice(0, 10);
}

const file = process.argv[2];
if (!file) throw new Error("Informe o JSON: npx tsx scripts/mensalidades/gerar-sql.mts <arquivo.json>");
const carga = JSON.parse(readFileSync(resolve(file), "utf8")) as Carga;
if (!/^\d{4}-\d{2}$/.test(carga.mes)) throw new Error("`mes` precisa ser aaaa-mm");

const out: string[] = ["-- Gerado por scripts/mensalidades/gerar-sql.mts. DADOS REAIS: não versionar.", "begin;"];

for (const a of carga.alunos) {
  out.push(`\n-- ${a.key}`);
  if (a.novo) {
    out.push(
      `insert into public.students (legacy_key, full_name, display_name, status) values (${lit(a.key)}, ${lit(a.nome)}, ${lit(a.nome.split(" ")[0])}, 'active') on conflict (legacy_key) do nothing;`,
    );
  }
  if (a.mensalidade != null) {
    out.push(
      `insert into public.student_plans (student_id, period, weekly_lessons, lessons_per_month, monthly_fee, contract_start, contract_end, fee_since)
select ${student(a.key)}, ${lit(a.plano ?? "monthly")}::public.plan_period, ${a.semana}, ${a.aulasMes}, ${num(a.mensalidade)}, ${lit(a.inicioContrato)}::date, ${lit(a.fimContrato)}::date, ${lit(a.valorDesde)}::date
where ${student(a.key)} is not null
on conflict (student_id) do update set period = excluded.period, weekly_lessons = excluded.weekly_lessons, lessons_per_month = excluded.lessons_per_month,
  monthly_fee = excluded.monthly_fee, contract_start = coalesce(excluded.contract_start, public.student_plans.contract_start),
  contract_end = coalesce(excluded.contract_end, public.student_plans.contract_end), fee_since = coalesce(excluded.fee_since, public.student_plans.fee_since);`,
    );
  }
  for (const [day, time] of a.horarios) {
    const wd = days[day];
    out.push(
      `insert into public.lesson_slots (student_id, weekday, start_time, duration_min, every_weeks, anchor_date)
select ${student(a.key)}, ${wd}, ${lit(time)}::time, 60, 1, ${lit(anchor(wd))}::date
where ${student(a.key)} is not null and not exists (select 1 from public.lesson_slots where student_id = ${student(a.key)} and created_at < now());`,
    );
  }
  if (a.pagoNoMes && a.mensalidade != null) {
    out.push(
      `insert into public.payments (student_id, ref_month, amount_due, amount_paid, paid_on, note)
select ${student(a.key)}, ${lit(`${carga.mes}-01`)}::date, ${a.mensalidade}, ${a.mensalidade}, ${lit(`${carga.mes}-05`)}::date, ${lit("Registrado a partir do caderno (data exata não anotada)")}
where ${student(a.key)} is not null
on conflict (student_id, ref_month) do nothing;`,
    );
  }
}

for (const r of carga.recesso ?? []) {
  out.push(
    `\ninsert into public.recess_periods (starts_on, ends_on, label) select ${lit(r.startsOn)}::date, ${lit(r.endsOn)}::date, ${lit(r.label)}
where not exists (select 1 from public.recess_periods where starts_on = ${lit(r.startsOn)}::date and ends_on = ${lit(r.endsOn)}::date);`,
  );
}

out.push("\ncommit;\n");
const target = resolve(file).replace(/\.json$/, ".sql");
writeFileSync(target, out.join("\n"));
console.log(`SQL gerado: ${target} (${carga.alunos.length} alunos)`);
