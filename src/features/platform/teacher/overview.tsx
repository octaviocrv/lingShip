import { ArrowRight, BookOpen, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { routes } from "@/config/routes";
import { Card, IconTile } from "../components/ui";

const metrics = [
  { label: "Receita", icon: Wallet },
  { label: "Matrículas", icon: BookOpen },
  { label: "Alunos ativos", icon: Users },
];

export function TeacherOverview() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[clamp(1.75rem,1.3rem+1.2vw,2.35rem)] font-semibold text-midnight">Visão geral</h1>
        <p className="mt-2 text-muted">Cursos, alunos e resultados em um só lugar.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.map(({ label, icon }) => (
          <Card key={label}>
            <IconTile icon={icon} tone="purple" />
            <p className="mt-4 text-sm text-muted">{label}</p>
            <p className="mt-1 text-xl font-semibold text-midnight">Sem dados</p>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="font-serif text-xl font-semibold text-midnight">Comece pelos cursos</h2>
        <p className="mt-2 text-sm text-muted">Os indicadores aparecerão quando houver cursos, alunos e vendas registrados.</p>
        <Link href={routes.platform.teacher.courses} className="mt-5 inline-flex items-center gap-2 font-semibold text-purple">Abrir cursos <ArrowRight aria-hidden className="size-4" /></Link>
      </Card>
    </div>
  );
}
