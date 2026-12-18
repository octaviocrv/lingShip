import { Card, PageHeader } from "../components/ui";

export function Materials() {
  return (
    <>
      <PageHeader title="Materiais" description="Arquivos e leituras disponíveis para você." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhum material disponível</h2>
        <p className="mt-2 text-sm text-muted">Os materiais aparecerão aqui quando forem publicados para você.</p>
      </Card>
    </>
  );
}
