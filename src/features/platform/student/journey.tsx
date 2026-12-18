import { Card, PageHeader } from "../components/ui";

export function Journey() {
  return (
    <>
      <PageHeader title="Meu percurso" description="Seu histórico de aulas e atividades." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Seu percurso começa aqui</h2>
        <p className="mt-2 text-sm text-muted">As atividades aparecerão quando você começar a estudar.</p>
      </Card>
    </>
  );
}
