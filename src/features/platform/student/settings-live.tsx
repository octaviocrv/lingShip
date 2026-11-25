"use client";

import { KeyRound, UserRound } from "lucide-react";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/validation";
import { initialsOf } from "@/lib/format";
import type { MyAccount } from "@/server/repositories/account";
import type { PlanTier } from "@/config/plan-tiers";
import type { MyBilling } from "@/server/repositories/my-billing";
import { MyPayments } from "./my-payments";
import { MyPlan } from "./my-plan";
import { Card, CardHeader, PageHeader } from "../components/ui";
import { NameForm, PasswordForm } from "../components/account-forms";
import { AvatarForm } from "../components/avatar-form";

const dateBR = (value: string | null) =>
  value ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value)) : null;

/** Configurações do aluno com dados reais: perfil, senha e privacidade (LGPD). */
export function SettingsLive({ account, billing, tier = null }: { account: MyAccount; billing: MyBilling; tier?: PlanTier | null }) {
  const since = dateBR(account.enrollment?.startedOn ?? null);
  return (
    <>
      <PageHeader title="Configurações" description="Seus dados de acesso, sua senha e seus pagamentos." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Perfil" icon={UserRound} />
          <AvatarForm initials={initialsOf(account.fullName) || "?"} name={account.fullName} photoUrl={account.avatarUrl} />
          <div className="mb-6">
            <p className="font-semibold text-midnight">{account.fullName}</p>
            {since && <p className="text-[0.8rem] text-muted">Na LingShip desde {since}</p>}
          </div>
          <NameForm fullName={account.fullName} />
          <dl className="mt-6 grid gap-3 text-[0.86rem] sm:grid-cols-2">
            <Info label="E-mail de acesso" value={account.email} />
            <Info label="WhatsApp" value={account.enrollment?.phone ?? "Não informado"} />
            {tier && <Info label="Sua categoria" value={`${tier.name} · ${tier.weekly}x por semana`} />}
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

        <MyPlan tier={tier} billing={billing} />

        <MyPayments billing={billing} tier={tier} />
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
