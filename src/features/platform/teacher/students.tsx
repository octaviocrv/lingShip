import { Card, PageHeader } from "../components/ui";

export function StudentsAndSales() {
  return (
    <>
      <PageHeader title="Alunos e vendas" description="Acompanhe seus alunos, pedidos e resultados financeiros." />
      <div className="grid gap-4 sm:grid-cols-3">
        {['Alunos ativos', 'Receita', 'Pedidos'].map((label) => <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-2 text-xl font-semibold text-midnight">Sem dados</p></Card>)}
      </div>
      <Card className="mt-6">
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhum registro ainda</h2>
        <p className="mt-2 text-sm text-muted">Alunos e vendas aparecerão aqui quando forem cadastrados ou importados.</p>
      </Card>
    </>
  );
}
