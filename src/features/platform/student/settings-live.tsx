"use client";

import { useActionState } from "react";
import { Download, KeyRound, Mail, ShieldCheck, UserRound } from "lucide-react";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/validation";
import type { MyAccount } from "@/server/repositories/account";
import { Avatar, Btn, btnClass, Card, CardHeader, PageHeader } from "../components/ui";
import { inputClass } from "../courses/new-course-form";
import { changeMyPasswordAction, updateMyNameAction } from "./account-actions";

const purposeLabel: Record<string, string> = {
  tratamento_de_dados: "Uso dos dados para as aulas e o acompanhamento",
  gravacao_de_aulas: "Gravação das aulas",
};

const dateBR = (value: string | null) =>
  value ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value)) : null;

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

/** Configurações do aluno com dados reais: perfil, senha e privacidade (LGPD). */
export function SettingsLive({ account }: { account: MyAccount }) {
  const since = dateBR(account.enrollment?.startedOn ?? null);
  return (
    <>
      <PageHeader title="Configurações" description="Seus dados de acesso, sua senha e a privacidade das suas informações." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Perfil" icon={UserRound} />
          <div className="mb-6 flex items-center gap-4">
            <Avatar initials={initials(account.fullName) || "?"} size="lg" />
            <div>
              <p className="font-semibold text-midnight">{account.fullName}</p>
              {since && <p className="text-[0.8rem] text-muted">Na LingShip desde {since}</p>}
            </div>
          </div>
          <NameForm fullName={account.fullName} />
          <dl className="mt-6 grid gap-3 text-[0.86rem] sm:grid-cols-2">
            <Info label="E-mail de acesso" value={account.email} />
            <Info label="WhatsApp" value={account.enrollment?.phone ?? "Não informado"} />
            {account.enrollment?.goal && <Info label="Objetivo combinado" value={account.enrollment.goal} wide />}
          </dl>
          <p className="mt-4 text-[0.78rem] leading-relaxed text-muted">
            Para trocar o e-mail de acesso, o WhatsApp ou o objetivo, fale com a Vanessa: esses dados ficam no seu cadastro com ela.
          </p>
        </Card>

        <Card>
          <CardHeader title="Senha" icon={KeyRound} description={`Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`} />
          <PasswordForm />
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Privacidade e dados" icon={ShieldCheck} />
          <p className="text-[0.88rem] leading-relaxed text-ink">
            Suas produções, encontros e atividades são visíveis só para você e para a Vanessa. Você pode baixar uma cópia de tudo o que
            a plataforma guarda sobre você ou pedir a exclusão dos seus dados quando quiser.
          </p>

          <h3 className="mt-6 text-[0.8rem] font-bold uppercase tracking-[0.12em] text-purple">Consentimentos registrados</h3>
          {account.consents.length === 0 ? (
            <p className="mt-2 text-[0.84rem] text-muted">Nenhum consentimento registrado ainda.</p>
          ) : (
            <ul className="mt-2 divide-y divide-hairline">
              {account.consents.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-[0.86rem]">
                  <span className="text-ink">{purposeLabel[c.purpose] ?? c.purpose}</span>
                  <span className="text-[0.78rem] text-muted">
                    {c.revokedAt ? `Revogado em ${dateBR(c.revokedAt)}` : `Aceito por ${c.grantedBy} em ${dateBR(c.grantedAt)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-wrap gap-2.5">
            <a href={routes.platform.student.myData} className={btnClass("secondary", "sm")} download>
              <Download aria-hidden />
              Baixar meus dados
            </a>
            <a
              href={`mailto:${siteConfig.email}?subject=${encodeURIComponent("Pedido de exclusão dos meus dados")}&body=${encodeURIComponent(`Olá, Vanessa. Peço a exclusão dos meus dados da plataforma LingShip.\n\nConta: ${account.email}`)}`}
              className={btnClass("ghost", "sm", "text-coral-deep hover:bg-coral/10")}
            >
              <Mail aria-hidden />
              Pedir exclusão dos dados
            </a>
          </div>
        </Card>
      </div>
    </>
  );
}

function Info({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-[0.75rem] font-semibold text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-ink">{value}</dd>
    </div>
  );
}

function NameForm({ fullName }: { fullName: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateMyNameAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return (
    <form action={action} noValidate className="space-y-3">
      <Field label="Nome" htmlFor="settings-name" error={errors.fullName}>
        <input id="settings-name" name="fullName" defaultValue={fullName} autoComplete="name" maxLength={120} className={inputClass} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "settings-name-erro" : undefined} />
      </Field>
      <Btn type="submit" size="sm" loading={pending}>
        {pending ? "Salvando" : "Salvar nome"}
      </Btn>
      <ActionFeedback state={state} />
    </form>
  );
}

function PasswordForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(changeMyPasswordAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const field = (name: "current" | "next" | "confirm", label: string, autoComplete: string) => (
    <Field label={label} htmlFor={`settings-${name}`} error={errors[name]}>
      <input
        id={`settings-${name}`}
        name={name}
        type="password"
        required
        autoComplete={autoComplete}
        maxLength={200}
        className={inputClass}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `settings-${name}-erro` : undefined}
      />
    </Field>
  );
  return (
    <form key={state?.ok ? "ok" : "form"} action={action} noValidate className="space-y-3">
      {field("current", "Senha atual", "current-password")}
      {field("next", "Nova senha", "new-password")}
      {field("confirm", "Repita a nova senha", "new-password")}
      <Btn type="submit" size="sm" loading={pending}>
        {pending ? "Trocando" : "Trocar senha"}
      </Btn>
      <ActionFeedback state={state} />
    </form>
  );
}
