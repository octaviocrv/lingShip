import { KeyRound, UserRound } from "lucide-react";
import type { Role } from "@/domain/types";
import { initialsOf } from "@/lib/format";
import { AvatarForm } from "../components/avatar-form";
import { NameForm, PasswordForm } from "../components/account-forms";
import { Card, CardHeader, PageHeader } from "../components/ui";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/validation";

/** Configurações da professora (e da equipe): foto, nome, e-mail de acesso e senha. */
export function TeacherSettings({ name, email, photoUrl, role, demo }: { name: string; email: string; photoUrl: string | null; role: Role; demo: boolean }) {
  return (
    <>
      <PageHeader title="Configurações" description="Seu perfil e seus dados de acesso." />
      {demo && <p className="mb-5 text-[0.84rem] text-muted">Modo demonstração: nada é salvo.</p>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Perfil" icon={UserRound} />
          <AvatarForm initials={initialsOf(name) || "?"} name={name} photoUrl={photoUrl} />
          <NameForm fullName={name} />
          <dl className="mt-6 grid gap-3 text-[0.86rem] sm:grid-cols-2">
            <div>
              <dt className="text-[0.75rem] font-semibold text-muted">E-mail de acesso</dt>
              <dd className="mt-0.5 break-words text-ink">{email}</dd>
            </div>
            <div>
              <dt className="text-[0.75rem] font-semibold text-muted">Função</dt>
              <dd className="mt-0.5 text-ink">{role === "admin" ? "Administração" : "Professora"}</dd>
            </div>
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
