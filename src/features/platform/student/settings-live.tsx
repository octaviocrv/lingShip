import { KeyRound, UserRound } from "lucide-react";
import type { Session } from "@/domain/types";
import { initialsOf } from "@/server/auth/session";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/validation";
import { AvatarForm } from "../components/avatar-form";
import { NameForm, PasswordForm } from "../components/account-forms";
import { Card, CardHeader, PageHeader } from "../components/ui";

/** Configurações da conta autenticada, sem dados de demonstração. */
export function SettingsLive({ session }: { session: Session }) {
  return (
    <>
      <PageHeader title="Configurações" description="Sua foto, seus dados de acesso e sua senha." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Perfil" icon={UserRound} />
          <AvatarForm initials={initialsOf(session.fullName) || "?"} name={session.fullName} photoUrl={session.avatarUrl} />
          <NameForm fullName={session.fullName} />
          <dl className="mt-6 text-sm">
            <dt className="font-semibold text-muted">E-mail de acesso</dt>
            <dd className="mt-1 break-words text-ink">{session.email}</dd>
          </dl>
        </Card>
        <Card>
          <CardHeader title="Senha" icon={KeyRound} description={`Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`} />
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
