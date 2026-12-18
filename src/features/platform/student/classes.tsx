import { Card, PageHeader } from "../components/ui";

export function MyClasses() {
  return (
    <>
      <PageHeader title="Minhas aulas" description="Aulas e gravações disponíveis para você." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhuma aula agendada</h2>
        <p className="mt-2 text-sm text-muted">Suas aulas aparecerão aqui quando forem marcadas.</p>
      </Card>
    </>
  );
}
