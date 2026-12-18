import { Card, PageHeader } from "../components/ui";

export function Exercises() {
  return (
    <>
      <PageHeader title="Exercícios" description="Suas atividades e entregas." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhum exercício disponível</h2>
        <p className="mt-2 text-sm text-muted">As atividades aparecerão aqui quando forem publicadas para você.</p>
      </Card>
    </>
  );
}
