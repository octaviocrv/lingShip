import type { StudentSummary } from "@/domain/types";
import { studentStatusLabel } from "@/domain/types";
import { initialsOf } from "@/server/auth/session";
import { Avatar, Card, PageHeader } from "../components/ui";

export function StudentsAndSales({ students, photos }: { students: StudentSummary[]; photos: Record<string, string> }) {
  const active = students.filter((student) => student.status === "active").length;
  return (
    <>
      <PageHeader title="Alunos e vendas" description="Acompanhe seus alunos, pedidos e resultados financeiros." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-muted">Alunos ativos</p><p className="mt-2 text-xl font-semibold text-midnight">{active}</p></Card>
        {['Receita', 'Pedidos'].map((label) => <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-2 text-xl font-semibold text-midnight">Sem dados</p></Card>)}
      </div>
      <Card className="mt-6">
        <h2 className="font-serif text-xl font-semibold text-midnight">Alunos</h2>
        {students.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nenhum aluno cadastrado ainda.</p>
        ) : (
          <ul className="mt-5 divide-y divide-hairline">
            {students.map((student) => {
              const photo = photos[student.id];
              return (
                <li key={student.id} className="flex items-center gap-3 py-3">
                  <Avatar src={photo} initials={initialsOf(student.fullName)} alt={photo ? student.fullName : undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-midnight">{student.fullName}</p>
                    {student.email && <p className="truncate text-sm text-muted">{student.email}</p>}
                  </div>
                  <span className="text-sm text-muted">{studentStatusLabel[student.status]}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
