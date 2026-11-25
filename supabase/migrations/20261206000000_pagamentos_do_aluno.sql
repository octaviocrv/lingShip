-- LingShip · migração: o aluno vê o próprio plano e as próprias faturas (Configurações > Pagamentos)
--
-- Decisão do Octávio em 05/12/2026: o aluno acompanha, em Configurações, o plano dele e se cada
-- mensalidade foi paga. Quem dá o "ok" do pagamento continua sendo a Vanessa (titular do
-- financeiro), registrando o recebimento em Administração > Mensalidades (payments.paid_on).
--
-- Isto NÃO abre as tabelas: payments e student_plans seguem fechadas para o aluno (RLS inalterado).
-- O acesso é por esta função, que só devolve linhas do próprio aluno (my_student_id()) e só as
-- colunas que ele precisa ver. Ficam de fora: observações internas, desconto, histórico de
-- versões do plano, valores de qualquer outro aluno e qualquer indicador agregado.

create function public.my_billing()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  sid uuid := public.my_student_id();
  this_month date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  plan jsonb;
begin
  if sid is null then
    return jsonb_build_object('plan', null, 'payments', '[]'::jsonb);
  end if;

  -- plano vigente neste mês (a versão mais recente já em vigor; plano inativo = sem plano)
  select case when p.inactive then null else jsonb_build_object(
           'label', p.plan_label,
           'period', p.period,
           'weekly_lessons', p.weekly_lessons,
           'monthly_fee', p.monthly_fee,
           'due_day', p.due_day,
           'contract_end', p.contract_end
         ) end
    into plan
    from public.student_plans p
   where p.student_id = sid and p.effective_month <= this_month
   order by p.effective_month desc, p.version_id desc
   limit 1;

  return jsonb_build_object(
    'plan', plan,
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'month', to_char(y.ref_month, 'YYYY-MM'),
               'amount_due', y.amount_due,
               'amount_paid', y.amount_paid,
               'paid_on', y.paid_on
             ) order by y.ref_month desc)
        from (select ref_month, amount_due, amount_paid, paid_on
                from public.payments
               where student_id = sid
               order by ref_month desc
               limit 24) y
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.my_billing() from public, anon;
grant execute on function public.my_billing() to authenticated;
