import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Layers, Pencil, Users } from "lucide-react";
import { routes } from "@/config/routes";
import { EmptyState } from "@/components/feedback";
import { listCourses } from "@/server/repositories/courses";
import { Card, PageHeader, Pill } from "../components/ui";
import { NewCourse } from "./new-course-form";

export const StatusPill = ({ status }: { status: "draft" | "published" | "archived" }) =>
  status === "published" ? (
    <Pill tone="success" icon={CheckCircle2}>
      Publicado
    </Pill>
  ) : (
    <Pill tone="warning" icon={Pencil}>
      Rascunho
    </Pill>
  );

/** Lista de cursos da professora (dados reais). */
export async function TeacherCourses() {
  const courses = await listCourses();

  return (
    <>
      <PageHeader
        title="Cursos"
        description="Crie cursos e módulos e libere para os alunos."
        actions={<NewCourse />}
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Nenhum curso ainda"
          description="Use “Novo curso” para criar o primeiro. Ele começa como rascunho: ninguém vê até você publicar e liberar para um aluno."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
          {courses.map((c) => (
            <Card key={c.id} as="article" className="group relative flex flex-col p-0 lg:p-0">
              <div className="relative aspect-[16/8] overflow-hidden rounded-t-box bg-surface">
                {c.coverUrl ? (
                  <Image src={c.coverUrl} alt="" fill unoptimized sizes="(min-width: 1536px) 30vw, 50vw" className="object-cover" />
                ) : (
                  <span className="absolute inset-0 grid place-items-center text-purple/40">
                    <BookOpen aria-hidden className="size-10" strokeWidth={1.5} />
                  </span>
                )}
                <span className="absolute left-4 top-4">
                  <StatusPill status={c.status} />
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5 lg:p-6">
                <h2 className="font-sans text-[1.1rem] font-semibold leading-snug text-[#241b3a]">
                  <Link href={routes.platform.teacher.course(c.id)} className="outline-none after:absolute after:inset-0 after:rounded-box hover:text-purple focus-visible:after:outline-2 focus-visible:after:outline-purple">
                    {c.title}
                  </Link>
                </h2>
                {c.description && <p className="mt-2 line-clamp-2 text-[0.9rem] leading-relaxed text-[#5a5370]">{c.description}</p>}
                <div className="mt-auto flex items-end justify-between gap-4 pt-5">
                  <p className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8rem] text-[#5a5370]">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers aria-hidden className="size-4" />
                      {c.modules} {c.modules === 1 ? "módulo" : "módulos"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen aria-hidden className="size-4" />
                      {c.lessons} {c.lessons === 1 ? "aula" : "aulas"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users aria-hidden className="size-4" />
                      {c.students} {c.students === 1 ? "aluno" : "alunos"}
                    </span>
                  </p>
                  <span aria-hidden className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#ede7ff] px-5 text-[0.84rem] font-bold text-[#4c1fb0] transition-colors group-hover:bg-[#5b2bd0] group-hover:text-white">
                    Editar curso
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
