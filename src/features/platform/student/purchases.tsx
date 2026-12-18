import { Card, PageHeader } from "../components/ui";

export function Purchases() {
  return (
    <>
      <PageHeader title="Compras" description="Seus pedidos e recibos." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Nenhuma compra registrada</h2>
        <p className="mt-2 text-sm text-muted">Seus pedidos aparecerão aqui quando você fizer uma compra.</p>
      </Card>
    </>
  );
}
