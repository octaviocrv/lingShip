import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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

      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-2 flex items-center gap-3">
            <p className="text-[0.78rem] font-semibold text-purple">Montagem do curso</p>
            <StatusPill status={course.status} />
          </div>
          <h1 className="font-serif text-[clamp(1.5rem,1.15rem+1vw,2rem)] font-semibold leading-tight text-midnight">{course.title}</h1>
        </div>
        <CourseStatusActions courseId={course.id} published={course.status === "published"} />
      </div>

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
