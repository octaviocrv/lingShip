import { BookOpen } from "lucide-react";
import { routes } from "@/config/routes";
import { BtnLink } from "../components/ui";

/** Cartão de um PDF nos materiais: abre o leitor imersivo em página própria. Livros só se leem aqui, sem baixar. */
export function BookCard({ id, name, size }: { id: string; name: string; size: string }) {
  return (
    <div className="rounded-tile bg-canvas p-3.5">
      <p className="truncate text-[0.86rem] font-semibold text-midnight">{name}</p>
      <p className="text-[0.72rem] text-muted">{size}</p>
      <div className="mt-3">
        <BtnLink href={routes.platform.student.reader(id)} size="sm">
          <BookOpen aria-hidden />
          Ler
        </BtnLink>
      </div>
    </div>
  );
}
