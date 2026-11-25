import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Download, FileText, GraduationCap, Layers, PlayCircle } from "lucide-react";
import { routes } from "@/config/routes";
import { EmptyState } from "@/components/feedback";
import { cn } from "@/lib/cn";
import type { CourseLesson, CourseModule, CourseSummary } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { flattenLessons, getCourse, listCourses } from "@/server/repositories/courses";
import { BtnLink, Card, CardHeader, OpenCue, PageHeader, Pill, ProgressBar } from "../components/ui";
import { LessonDoneButton } from "./lesson-done-button";
import { fileSize } from "./limits";

const s = routes.platform.student;

const lessonsLabel = (n: number) => `${n} ${n === 1 ? "aula" : "aulas"}`;

function Cover({ url, sizes, priority }: { url: string | null; sizes: string; priority?: boolean }) {
  return url ? (
    <Image src={url} alt="" fill unoptimized priority={priority} sizes={sizes} className="object-cover" />
  ) : (
    <span className="absolute inset-0 grid place-items-center bg-surface text-purple/40">
      <BookOpen aria-hidden className="size-10" strokeWidth={1.5} />
    </span>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Meus cursos                                                                               */
/* ----------------------------------------------------------------------------------------- */

function CourseRow({ course }: { course: CourseSummary }) {
  const href = s.course(course.id);
  const percent = course.lessons ? Math.round((course.done / course.lessons) * 100) : 0;
  const finished = course.lessons > 0 && course.done >= course.lessons;

  return (
    <article className="grid overflow-hidden rounded-box bg-card shadow-card md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
      <Link href={href} className="relative block aspect-[16/9] md:aspect-auto md:min-h-56" tabIndex={-1} aria-hidden>
        <Cover url={course.coverUrl} sizes="(min-width: 768px) 300px, 100vw" />
      </Link>
      <div className="flex flex-col p-5 lg:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="purple">Curso</Pill>
          {finished && (
            <Pill tone="success" icon={Check}>
              Concluído
            </Pill>
          )}
        </div>
        <h3 className="mt-3 font-serif text-[1.35rem] font-semibold leading-snug text-midnight">
          <Link href={href} className="hover:text-purple">
            {course.title}
          </Link>
        </h3>
        {course.description && <p className="mt-1.5 line-clamp-3 max-w-2xl text-[0.88rem] leading-relaxed text-muted">{course.description}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.76rem] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Layers aria-hidden className="size-3.5" />
            {course.modules} {course.modules === 1 ? "módulo" : "módulos"} · {lessonsLabel(course.lessons)}
          </span>
        </p>
        <div className="mt-auto grid gap-5 pt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-md">
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.78rem]">
              <span className="text-muted">
                {course.done} de {course.lessons} aulas concluídas
              </span>
              <span className="font-semibold text-midnight">{percent}%</span>
            </div>
            <ProgressBar value={course.done} max={Math.max(course.lessons, 1)} label={`${course.title}: aulas concluídas`} />
          </div>
          <BtnLink href={href}>
            {finished ? "Rever o curso" : course.done ? "Continuar" : "Começar"}
            <ArrowRight aria-hidden />
          </BtnLink>
        </div>
      </div>
    </article>
  );
}

/** Meus cursos: só os publicados que a professora liberou (o banco já filtra). */
export async function MyCourses() {
  const session = await requireRole("student");
  const courses = await listCourses(session.studentId);

  return (
    <>
      <PageHeader title="Meus cursos" description="Cursos liberados para você e o seu progresso." />
      {courses.length === 0 ? (
        <EmptyState icon={GraduationCap} title="Nenhum curso liberado ainda" description="Quando a Vanessa liberar um curso para você, ele aparece aqui." />
      ) : (
        <div className="space-y-6">
          {courses.map((c) => (
            <CourseRow key={c.id} course={c} />
          ))}
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Página do curso                                                                           */
/* ----------------------------------------------------------------------------------------- */

function LessonList({ courseId, lessons, currentId, compact }: { courseId: string; lessons: CourseLesson[]; currentId?: string; compact?: boolean }) {
  if (lessons.length === 0) return <p className="px-3 py-3 text-[0.84rem] text-muted">Este módulo ainda não tem aulas.</p>;
  return (
    <ol>
      {lessons.map((l, i) => {
        const current = l.id === currentId;
        return (
          <li key={l.id}>
            <Link
              href={s.lesson(courseId, l.id)}
              aria-current={current ? "page" : undefined}
              className={cn("group flex items-center gap-3.5 rounded-tile px-3 transition-colors", compact ? "py-2.5" : "py-3.5", current ? "bg-surface" : "hover:bg-canvas")}
            >
              <span className={cn("grid shrink-0 place-items-center rounded-full border", compact ? "size-8" : "size-9", l.done ? "border-orange bg-orange text-midnight" : "border-hairline bg-card text-muted")}>
                {l.done ? <Check aria-hidden className="size-4" strokeWidth={3} /> : <PlayCircle aria-hidden className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.7rem] font-semibold text-muted">Aula {i + 1}</span>
                <span className={cn("block font-semibold leading-snug group-hover:text-purple", compact ? "text-[0.84rem]" : "text-[0.95rem]", current ? "text-purple" : "text-midnight")}>{l.title}</span>
                {l.done && <span className="sr-only"> (concluída)</span>}
              </span>
              {!compact && l.attachments.length > 0 && (
                <span className="shrink-0 text-[0.74rem] text-muted">
                  {l.attachments.length} {l.attachments.length === 1 ? "material" : "materiais"}
                </span>
              )}
              {!compact && !current && <OpenCue label={l.done ? "Rever" : "Abrir"} />}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function ModuleItem({ courseId, module: m, number, defaultOpen }: { courseId: string; module: CourseModule; number: number; defaultOpen: boolean }) {
  const done = m.lessons.filter((l) => l.done).length;
  const complete = m.lessons.length > 0 && done === m.lessons.length;

  return (
    <details open={defaultOpen} className="group/module rounded-box bg-card shadow-card [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-box p-5 outline-none focus-visible:ring-2 focus-visible:ring-purple/40 lg:px-6">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-full font-serif text-[1.05rem] font-semibold", complete ? "bg-orange text-midnight" : "bg-midnight text-snow")}>
          {complete ? <Check aria-hidden className="size-5" strokeWidth={3} /> : number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.74rem] font-semibold text-purple">Módulo {number}</span>
          <span className="mt-0.5 block font-serif text-[1.15rem] font-semibold leading-snug text-midnight">{m.title}</span>
          <span className="mt-0.5 block text-[0.8rem] text-muted">{lessonsLabel(m.lessons.length)}</span>
        </span>
        <span className="hidden w-36 shrink-0 sm:block">
          <span className="mb-1.5 block text-right text-[0.74rem] font-semibold text-midnight">
            {done}/{m.lessons.length} concluídas
          </span>
          <ProgressBar value={done} max={Math.max(m.lessons.length, 1)} label={`Módulo ${number}: aulas concluídas`} />
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform group-open/module:rotate-180" />
      </summary>
      <div className="border-t border-hairline px-2 pb-3 pt-2 lg:px-3">
        <LessonList courseId={courseId} lessons={m.lessons} />
      </div>
    </details>
  );
}

export async function CoursePage({ courseId }: { courseId: string }) {
  const session = await requireRole("student");
  const course = await getCourse(courseId, session.studentId);
  if (!course) notFound();

  const lessons = flattenLessons(course);
  const done = lessons.filter((l) => l.done).length;
  const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const pending = lessons.find((l) => !l.done);
  const next = pending ?? lessons[0];
  const openModuleId = pending?.moduleId ?? course.modules[0]?.id;

  return (
    <div>
      <Link href={s.courses} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Meus cursos
      </Link>

      <Card className="mb-8 grid gap-6 p-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:p-4">
        <div className="relative aspect-[16/9] overflow-hidden rounded-tile md:aspect-auto md:min-h-48">
          <Cover url={course.coverUrl} sizes="(min-width: 768px) 260px, 100vw" priority />
        </div>
        <div className="flex flex-col p-1 md:py-3 md:pr-4">
          <p className="text-[0.78rem] font-semibold text-purple">Curso</p>
          <h1 className="mt-1.5 font-serif text-[clamp(1.6rem,1.2rem+1.3vw,2.3rem)] font-semibold leading-[1.15] text-midnight">{course.title}</h1>
          {course.description && <p className="mt-3 max-w-2xl whitespace-pre-line text-[0.92rem] leading-relaxed text-ink">{course.description}</p>}
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.82rem] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Layers aria-hidden className="size-4" />
              {course.modules.length} {course.modules.length === 1 ? "módulo" : "módulos"} · {lessonsLabel(lessons.length)}
            </span>
          </p>

          {lessons.length > 0 && next && (
            <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="max-w-md">
                <div className="mb-1.5 flex justify-between text-[0.8rem]">
                  <span className="text-muted">
                    {done} de {lessons.length} aulas concluídas
                  </span>
                  <span className="font-semibold text-midnight">{percent}%</span>
                </div>
                <ProgressBar value={done} max={lessons.length} label="Aulas concluídas no curso" />
              </div>
              <BtnLink href={s.lesson(course.id, next.id)} variant="dark">
                {done === 0 ? "Começar o curso" : done === lessons.length ? "Rever o curso" : "Continuar"}
                <ArrowRight aria-hidden />
              </BtnLink>
            </div>
          )}
        </div>
      </Card>

      <section aria-labelledby="modulos">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="modulos" className="font-sans text-[1.1rem] font-semibold text-midnight">
            Módulos e aulas
          </h2>
          <p className="text-[0.78rem] text-muted">Você pode abrir qualquer aula, na ordem que fizer sentido.</p>
        </div>
        {course.modules.length === 0 ? (
          <EmptyState icon={Layers} title="Este curso ainda não tem aulas" description="A Vanessa está preparando o conteúdo. Volte em breve." />
        ) : (
          <div className="space-y-4">
            {course.modules.map((m, i) => (
              <ModuleItem key={m.id} courseId={course.id} module={m} number={i + 1} defaultOpen={m.id === openModuleId} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Aula                                                                                      */
/* ----------------------------------------------------------------------------------------- */

export async function LessonPage({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const session = await requireRole("student");
  const course = await getCourse(courseId, session.studentId);
  if (!course) notFound();

  const lessons = flattenLessons(course);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();
  const lesson = lessons[index];
  const prev = lessons[index - 1];
  const nextOne = lessons[index + 1];
  const moduleIndex = course.modules.findIndex((m) => m.id === lesson.moduleId);
  const inModule = course.modules[moduleIndex]?.lessons.findIndex((l) => l.id === lesson.id) ?? 0;

  return (
    <div>
      <Link href={s.course(course.id)} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        {course.title}
      </Link>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
        <div className="min-w-0">
          {lesson.videoUrl ? (
            <video key={lesson.id} src={lesson.videoUrl} controls controlsList="nodownload" playsInline preload="metadata" className="aspect-video w-full rounded-box bg-midnight shadow-card" />
          ) : (
            <div className="grid aspect-video w-full place-items-center rounded-box bg-midnight text-center text-snow/80 shadow-card">
              <div>
                <PlayCircle aria-hidden className="mx-auto size-10" strokeWidth={1.5} />
                <p className="mt-2 text-[0.9rem]">Esta aula ainda não tem vídeo.</p>
              </div>
            </div>
          )}

          <div className="mt-6">
            <p className="text-[0.78rem] font-semibold text-purple">
              Módulo {moduleIndex + 1} · Aula {inModule + 1}
            </p>
            <h1 className="mt-1.5 font-serif text-[clamp(1.5rem,1.15rem+1vw,2rem)] font-semibold leading-tight text-midnight">{lesson.title}</h1>
            {lesson.description && <p className="mt-3 max-w-3xl whitespace-pre-line text-[0.95rem] leading-relaxed text-ink">{lesson.description}</p>}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <LessonDoneButton courseId={course.id} lessonId={lesson.id} done={lesson.done} />
            <span className="ml-auto flex gap-2">
              {prev && (
                <BtnLink href={s.lesson(course.id, prev.id)} variant="secondary">
                  <ArrowLeft aria-hidden />
                  Anterior
                </BtnLink>
              )}
              {nextOne && (
                <BtnLink href={s.lesson(course.id, nextOne.id)} variant="dark">
                  Próxima
                  <ArrowRight aria-hidden />
                </BtnLink>
              )}
            </span>
          </div>

          {lesson.attachments.length > 0 && (
            <Card className="mt-8">
              <CardHeader title="Materiais da aula" icon={FileText} description="Baixe para estudar com calma." />
              <ul className="space-y-2.5">
                {lesson.attachments.map((a) => (
                  <li key={a.id}>
                    {a.url ? (
                      <a href={a.url} className="flex items-center gap-3 rounded-tile bg-canvas px-4 py-3 transition-colors hover:bg-surface">
                        <FileText aria-hidden className="size-5 shrink-0 text-purple" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.9rem] font-semibold text-midnight">{a.name}</span>
                          <span className="text-[0.74rem] text-muted">{fileSize(a.sizeBytes)}</span>
                        </span>
                        <Download aria-hidden className="size-4 shrink-0 text-purple" />
                        <span className="sr-only">Baixar</span>
                      </a>
                    ) : (
                      <span className="block rounded-tile bg-canvas px-4 py-3 text-[0.9rem] text-muted">{a.name} (indisponível agora)</span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <aside aria-label="Aulas do curso" className="space-y-4">
          {course.modules.map((m, i) => (
            <Card key={m.id} className="p-4 lg:p-4">
              <p className="px-2 text-[0.72rem] font-semibold text-purple">Módulo {i + 1}</p>
              <h2 className="mb-1.5 px-2 font-serif text-[1rem] font-semibold text-midnight">{m.title}</h2>
              <LessonList courseId={course.id} lessons={m.lessons} currentId={lesson.id} compact />
            </Card>
          ))}
        </aside>
      </div>
    </div>
  );
}
