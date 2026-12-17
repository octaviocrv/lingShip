import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Notice } from "@/components/feedback";
import { routes } from "@/config/routes";
import { flattenLessons, getCourse, listCourseStudents } from "@/server/repositories/courses";
import { AccessCard, CourseDetailsCard, CourseStatusActions, ModulesEditor } from "./course-editor";
import { StatusPill } from "./teacher-courses";

/** Tela de montagem do curso: módulos e aulas à esquerda; dados, capa e acesso à direita. */
export async function TeacherCoursePage({ courseId }: { courseId: string }) {
  const course = await getCourse(courseId);
  if (!course) notFound();
  const students = await listCourseStudents(courseId);
  const totalLessons = flattenLessons(course).length;

  return (
    <div>
      <Link href={routes.platform.teacher.courses} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Cursos
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-2 flex items-center gap-3">
            <p className="text-[0.78rem] font-semibold text-purple">Montagem do curso</p>
            <StatusPill status={course.status} />
          </div>
          <h1 className="font-sans text-[2rem] font-bold leading-[1.15] tracking-[-0.015em] text-[#241b3a]">{course.title}</h1>
        </div>
        <CourseStatusActions courseId={course.id} published={course.status === "published"} />
      </div>

      <Notice tone="info" className="mb-6" title="Como organizar aulas e módulos">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Reordenar:</strong> arraste a linha de uma aula ou o cabeçalho de um módulo para alterar sua posição.</li>
          <li><strong>Visualizar detalhes:</strong> clique sobre uma aula.</li>
          <li><strong>Usar o teclado:</strong> selecione o ícone de arraste e utilize as setas ↑ ou ↓ para alterar a ordem.</li>
        </ul>
      </Notice>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ModulesEditor course={course} />
        <aside className="space-y-6">
          <CourseDetailsCard course={course} />
          <AccessCard courseId={course.id} students={students} totalLessons={totalLessons} published={course.status === "published"} />
        </aside>
      </div>
    </div>
  );
}
