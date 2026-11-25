import Link from "next/link";
import { Dumbbell } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { PageHeader } from "../components/ui";

const kinds = [
  { id: "todos", label: "Todos" },
  { id: "leitura", label: "Leitura" },
  { id: "escuta", label: "Escuta" },
  { id: "escrita", label: "Escrita" },
  { id: "quiz", label: "Quiz" },
  { id: "pronuncia", label: "Pronúncia" },
] as const;

/**
 * Praticar: treinamentos por habilidade, separados das tarefas (que a professora manda para entregar).
 * Ainda não há treinamentos cadastrados: a tela mostra o filtro e o estado vazio (ideias em docs/treinamentos-ideias.md).
 */
export function StudentPractice({ kind }: { kind?: string }) {
  const active = kinds.find((k) => k.id === kind)?.id ?? "todos";
  return (
    <>
      <PageHeader title="Treinamentos" description="Pratique suas habilidades com os exercícios da sua professora." />
      <nav aria-label="Filtrar por habilidade" className="no-scrollbar mb-7 flex gap-1.5 overflow-x-auto pb-1">
        {kinds.map((k) => (
          <Link
            key={k.id}
            href={k.id === "todos" ? routes.platform.student.practice : `${routes.platform.student.practice}?tipo=${k.id}`}
            aria-current={active === k.id ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center rounded-full px-5 text-[0.84rem] font-semibold shadow-card transition-colors",
              active === k.id ? "bg-midnight text-snow" : "bg-card text-midnight hover:bg-surface",
            )}
          >
            {k.label}
          </Link>
        ))}
      </nav>
      <EmptyState icon={Dumbbell} title="Nenhum exercício disponível no momento." description="Quando a Vanessa liberar treinamentos, eles aparecem aqui." />
    </>
  );
}
