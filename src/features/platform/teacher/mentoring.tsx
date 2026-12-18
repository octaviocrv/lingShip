import { Card, PageHeader } from "../components/ui";

export function TeacherMentoring() {
  return (
    <>
      <PageHeader title="Mentoria" description="Ciclos, candidaturas e alunos da mentoria." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhum ciclo cadastrado</h2>
        <p className="mt-2 text-sm text-muted">Quando um ciclo for criado, as vagas e candidaturas aparecerão aqui.</p>
      </Card>
    </>
  );
}
