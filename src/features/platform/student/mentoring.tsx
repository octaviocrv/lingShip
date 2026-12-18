import { Card, PageHeader } from "../components/ui";

export function StudentMentoring() {
  return (
    <>
      <PageHeader title="Mentoria" description="Informações sobre acompanhamento individual." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhum ciclo aberto no momento</h2>
        <p className="mt-2 text-sm text-muted">As informações sobre vagas e inscrições aparecerão quando um ciclo for publicado.</p>
      </Card>
    </>
  );
}
