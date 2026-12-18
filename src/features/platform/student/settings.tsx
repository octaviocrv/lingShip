import { Card, PageHeader } from "../components/ui";

export function Settings() {
  return (
    <>
      <PageHeader title="Configurações" description="Sua conta e suas preferências." />
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Sua conta</h2>
        <p className="mt-2 text-sm text-muted">Os dados do seu perfil aparecerão aqui quando sua conta estiver conectada.</p>
      </Card>
    </>
  );
}
