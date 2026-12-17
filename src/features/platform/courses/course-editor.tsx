"use client";

import { useActionState, useOptimistic, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  BookOpen,
  ChevronDown,
  FileText,
  GripVertical,
  ImagePlus,
  Layers,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import type { ActionState, CourseDetail, CourseLesson, CourseModule, CourseStudent } from "@/domain/types";
import { ActionFeedback, EmptyState } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/format";
import { Avatar, Btn, Card, CardHeader, Pill } from "../components/ui";
import {
  addLessonAction,
  addModuleAction,
  deleteCourseAction,
  deleteLessonAction,
  deleteModuleAction,
  reorderModuleAction,
  reorderLessonAction,
  prepareUploadAction,
  registerAttachmentAction,
  registerCoverAction,
  registerVideoAction,
  removeAttachmentAction,
  removeCoverAction,
  removeVideoAction,
  renameModuleAction,
  setCourseAccessAction,
  setCourseStatusAction,
  updateCourseAction,
  updateLessonAction,
} from "./actions";
import { COURSE_BUCKET } from "@/server/repositories/courses.constants";
import { ConfirmButton } from "./confirm-button";
import { FileUpload } from "./file-upload";
import { useReorderGesture } from "./use-reorder-gesture";
import { fileSize, maxLabel } from "./limits";
import { inputClass, textareaClass } from "../components/form-styles";
import { Toast, useAction } from "./use-action";

/* ----------------------------------------------------------------------------------------- */
/* Publicar, voltar para rascunho e excluir                                                  */
/* ----------------------------------------------------------------------------------------- */

export function CourseStatusActions({ courseId, published }: { courseId: string; published: boolean }) {
  const { run, pending, result, setResult } = useAction();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Btn
          variant={published ? "secondary" : "primary"}
          loading={pending}
          onClick={() => run(() => setCourseStatusAction(courseId, published ? "draft" : "published"))}
        >
          {published ? "Voltar para rascunho" : "Publicar curso"}
        </Btn>
        <ConfirmButton size="md" variant="secondary" pending={pending} onConfirm={() => run(() => deleteCourseAction(courseId))}>
          <Trash2 aria-hidden />
          Excluir curso
        </ConfirmButton>
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Dados do curso e capa                                                                     */
/* ----------------------------------------------------------------------------------------- */

export function CourseDetailsCard({ course }: { course: Pick<CourseDetail, "id" | "title" | "description" | "coverUrl"> }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateCourseAction.bind(null, course.id), null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const cover = useAction();

  return (
    <Card>
      <CardHeader title="Dados do curso" />

      <div className="mb-5">
        <div className="relative aspect-[16/8] overflow-hidden rounded-tile bg-surface">
          {course.coverUrl ? (
            <Image src={course.coverUrl} alt="Capa do curso" fill unoptimized sizes="380px" className="object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-center text-purple/50">
              <span>
                <ImagePlus aria-hidden className="mx-auto size-8" strokeWidth={1.5} />
                <span className="mt-1.5 block text-[0.78rem] font-medium">Sem capa</span>
              </span>
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <FileUpload
            kind="cover"
            bucket={COURSE_BUCKET}
            prepare={(f) => prepareUploadAction({ courseId: course.id, kind: "cover", fileName: f.name, size: f.size, mime: f.mime })}
            label={course.coverUrl ? "Trocar capa" : "Enviar capa"}
            icon={<ImagePlus aria-hidden />}
            onUploaded={(f) => registerCoverAction(course.id, f.path)}
          />
          {course.coverUrl && (
            <ConfirmButton confirmLabel="Remover" pending={cover.pending} onConfirm={() => cover.run(() => removeCoverAction(course.id))}>
              Remover capa
            </ConfirmButton>
          )}
        </div>
        <p className="mt-2 text-[0.74rem] text-muted">JPG, PNG ou WebP, até {maxLabel}. Proporção 16:8 fica melhor.</p>
        <Toast result={cover.result} onClose={() => cover.setResult(null)} />
      </div>

      <form action={action} noValidate className="space-y-4">
        <Field label="Título" htmlFor="course-title" error={errors.title}>
          <input id="course-title" name="title" defaultValue={course.title} required maxLength={140} className={inputClass} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? "course-title-erro" : undefined} />
        </Field>
        <Field label="Descrição" htmlFor="course-description" error={errors.description}>
          <textarea id="course-description" name="description" defaultValue={course.description ?? ""} rows={4} maxLength={2000} className={textareaClass} />
        </Field>
        <Btn type="submit" loading={pending}>
          {pending ? "Salvando" : "Salvar dados"}
        </Btn>
        <ActionFeedback state={state} />
      </form>
    </Card>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Módulos e aulas                                                                           */
/* ----------------------------------------------------------------------------------------- */

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-8 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-surface hover:text-purple disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted"
    >
      {children}
    </button>
  );
}

/** Campo + botão para criar módulo ou aula. */
function AddRow({ placeholder, label, onAdd, pending }: { placeholder: string; label: string; onAdd: (title: string) => void; pending: boolean }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onAdd(value);
        setValue("");
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} maxLength={160} className={inputClass} />
      </label>
      <Btn type="submit" variant="soft" disabled={pending || !value.trim()}>
        <Plus aria-hidden />
        {label}
      </Btn>
    </form>
  );
}

export function ModulesEditor({ course }: { course: CourseDetail }) {
  const { run, pending, result, setResult } = useAction();
  const lessonCount = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const [orderedModules, setOrderedModules] = useOptimistic(course.modules, (modules, change: { id: string; toIndex: number }) => {
    const next = [...modules];
    const fromIndex = next.findIndex((module) => module.id === change.id);
    if (fromIndex < 0) return modules;
    const [module] = next.splice(fromIndex, 1);
    next.splice(change.toIndex, 0, module);
    return next;
  });
  const listRef = useRef<HTMLOListElement>(null);
  const placeModule = (moduleId: string, toIndex: number) => {
    const fromIndex = orderedModules.findIndex((module) => module.id === moduleId);
    if (pending || fromIndex < 0 || toIndex < 0 || toIndex >= orderedModules.length || fromIndex === toIndex) return;
    run(async () => {
      setOrderedModules({ id: moduleId, toIndex });
      return reorderModuleAction(course.id, moduleId, toIndex);
    });
  };
  const gesture = useReorderGesture({
    listRef,
    attribute: "data-module-id",
    disabled: pending,
    onDrop: (moduleId, target) => {
      const remaining = orderedModules.filter((module) => module.id !== moduleId);
      const index = remaining.findIndex((module) => module.id === target.id);
      if (index >= 0) placeModule(moduleId, index + (target.after ? 1 : 0));
    },
  });

  return (
    <Card>
      <CardHeader
        title="Módulos e aulas"
        icon={Layers}
        description="Gerencie e organize os módulos e as aulas do seu curso."
        action={<Pill tone="purple">{lessonCount} {lessonCount === 1 ? "aula" : "aulas"}</Pill>}
      />

      {course.modules.length === 0 ? (
        <EmptyState size="inline" icon={Layers} title="Nenhum módulo ainda" description="Crie o primeiro módulo abaixo (ex.: “Módulo 1 · Primeiros passos”) e depois adicione as aulas." className="mb-4" />
      ) : (
        <ol ref={listRef} className="mb-5 space-y-4">
          {orderedModules.map((m, i) => (
            <ModuleBlock key={m.id} courseId={course.id} module={m} index={i} dragging={gesture.draggingId === m.id} dropPosition={gesture.dropTarget?.id === m.id ? (gesture.dropTarget.after ? "after" : "before") : null} dragProps={gesture.bind(m.id)} onKeyboardMove={(direction) => placeModule(m.id, i + direction)} run={run} pending={pending} />
          ))}
        </ol>
      )}

      <AddRow placeholder="Nome do novo módulo" label="Adicionar módulo" pending={pending} onAdd={(t) => run(() => addModuleAction(course.id, t))} />
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}

type Run = ReturnType<typeof useAction>["run"];
type DragProps = ReturnType<ReturnType<typeof useReorderGesture>["bind"]>;

function ModuleBlock({ courseId, module: m, index, dragging, dropPosition, dragProps, onKeyboardMove, run, pending }: { courseId: string; module: CourseModule; index: number; dragging: boolean; dropPosition: "before" | "after" | null; dragProps: DragProps; onKeyboardMove: (direction: -1 | 1) => void; run: Run; pending: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(m.title);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [orderedLessons, setOrderedLessons] = useOptimistic(m.lessons, (lessons, change: { id: string; toIndex: number }) => {
    const next = [...lessons];
    const fromIndex = next.findIndex((lesson) => lesson.id === change.id);
    if (fromIndex < 0) return lessons;
    const [lesson] = next.splice(fromIndex, 1);
    next.splice(change.toIndex, 0, lesson);
    return next;
  });
  const listRef = useRef<HTMLOListElement>(null);

  const placeLesson = (lessonId: string, toIndex: number) => {
    const fromIndex = orderedLessons.findIndex((lesson) => lesson.id === lessonId);
    if (pending || fromIndex < 0 || toIndex < 0 || toIndex >= orderedLessons.length || toIndex === fromIndex) return;
    run(async () => {
      setOrderedLessons({ id: lessonId, toIndex });
      return reorderLessonAction(courseId, m.id, lessonId, toIndex);
    });
  };

  const lessonGesture = useReorderGesture({
    listRef,
    attribute: "data-lesson-id",
    disabled: pending,
    onDrop: (lessonId, target) => {
      const remaining = orderedLessons.filter((lesson) => lesson.id !== lessonId);
      const targetIndex = remaining.findIndex((lesson) => lesson.id === target.id);
      if (targetIndex >= 0) placeLesson(lessonId, targetIndex + (target.after ? 1 : 0));
    },
  });

  return (
    <li data-module-id={m.id} className={cn("relative rounded-box border border-hairline bg-canvas/50 p-3 sm:p-4", dragging && "opacity-55")}>
      {dropPosition && <span aria-hidden className={cn("pointer-events-none absolute inset-x-2 z-10 h-1 rounded-full bg-purple", dropPosition === "before" ? "-top-1" : "-bottom-1")} />}
      <div {...dragProps} className={cn("flex touch-none items-center gap-3", !editing && "cursor-grab active:cursor-grabbing")}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-midnight font-sans text-[0.95rem] font-semibold text-snow">{index + 1}</span>
        {!editing && <button type="button" aria-label={`Mover módulo ${m.title}. Use as setas para cima e para baixo.`} title="Arraste o cabeçalho para trocar a ordem" disabled={pending} onKeyDown={(event) => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); onKeyboardMove(event.key === "ArrowUp" ? -1 : 1); } }} className="grid size-9 shrink-0 place-items-center rounded-md text-muted outline-none hover:bg-white hover:text-purple focus-visible:ring-2 focus-visible:ring-purple/40 disabled:opacity-50"><GripVertical aria-hidden className="size-5" /></button>}
        {editing ? (
          <form data-no-drag
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => renameModuleAction(courseId, m.id, name), () => setEditing(false));
            }}
          >
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={140} autoFocus aria-label="Nome do módulo" className={cn(inputClass, "h-9")} />
            <Btn type="submit" size="sm" disabled={pending}>
              Salvar
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => { setName(m.title); setEditing(false); }}>
              Cancelar
            </Btn>
          </form>
        ) : (
          <h3 className="min-w-0 flex-1 truncate font-sans text-[1.05rem] font-semibold text-[#241b3a]">{m.title}</h3>
        )}
        {!editing && (
          <div data-no-drag className="flex shrink-0 items-center">
            <IconBtn label="Renomear módulo" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
            </IconBtn>
          </div>
        )}
      </div>

      <ol ref={listRef} className="mt-3 space-y-2">
        {orderedLessons.map((l, li) => (
          <LessonRow
            key={l.id}
            courseId={courseId}
            lesson={l}
            index={li}
            open={openLesson === l.id}
            onToggle={() => setOpenLesson(openLesson === l.id ? null : l.id)}
            dragging={lessonGesture.draggingId === l.id}
            dropPosition={lessonGesture.dropTarget?.id === l.id ? (lessonGesture.dropTarget.after ? "after" : "before") : null}
            dragProps={lessonGesture.bind(l.id)}
            onKeyboardMove={(direction) => placeLesson(l.id, li + direction)}
            run={run}
            pending={pending}
          />
        ))}
      </ol>
      {m.lessons.length === 0 && <p className="mt-3 rounded-tile border border-dashed border-hairline px-4 py-3 text-[0.82rem] text-muted">Este módulo ainda não tem aulas.</p>}

      <div className="mt-3 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <AddRow placeholder="Título da nova aula" label="Adicionar aula" pending={pending} onAdd={(t) => run(() => addLessonAction(courseId, m.id, t))} />
        </div>
        <ConfirmButton confirmLabel="Excluir módulo" pending={pending} onConfirm={() => run(() => deleteModuleAction(courseId, m.id))}>
          <Trash2 aria-hidden />
          Excluir módulo
        </ConfirmButton>
      </div>
    </li>
  );
}

function LessonRow({
  courseId,
  lesson,
  index,
  open,
  onToggle,
  dragging,
  dropPosition,
  dragProps,
  onKeyboardMove,
  run,
  pending,
}: {
  courseId: string;
  lesson: CourseLesson;
  index: number;
  open: boolean;
  onToggle: () => void;
  dragging: boolean;
  dropPosition: "before" | "after" | null;
  dragProps: DragProps;
  onKeyboardMove: (direction: -1 | 1) => void;
  run: Run;
  pending: boolean;
}) {
  return (
    <li data-lesson-id={lesson.id} className={cn("relative rounded-tile border border-hairline bg-card", dragging && "opacity-55")}>
      {dropPosition && <span aria-hidden className={cn("pointer-events-none absolute inset-x-2 z-10 h-1 rounded-full bg-purple", dropPosition === "before" ? "-top-1" : "-bottom-1")} />}
      <div {...dragProps} className="flex touch-none cursor-grab items-center gap-2 px-3 py-2.5 active:cursor-grabbing">
        <button
          type="button"
          aria-label={`Mover ${lesson.title}. Use as setas para cima e para baixo no teclado.`}
          title="Arraste a linha para trocar a ordem"
          disabled={pending}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              onKeyboardMove(event.key === "ArrowUp" ? -1 : 1);
            }
          }}
          className="grid size-9 shrink-0 place-items-center rounded-md text-muted outline-none hover:bg-canvas hover:text-purple focus-visible:ring-2 focus-visible:ring-purple/40 disabled:opacity-50"
        >
          <GripVertical aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          title="Clique para abrir; arraste para mudar a ordem"
          className="flex min-w-0 flex-1 cursor-grab items-center gap-3 rounded-md text-left outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-purple/40"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-canvas text-[0.74rem] font-bold text-midnight">{index + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9rem] font-semibold text-midnight">{lesson.title}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.74rem] text-muted">
              <span className={cn("inline-flex items-center gap-1", lesson.videoName ? "text-success" : "")}>
                <Video aria-hidden className="size-3.5" />
                {lesson.videoName ? "Com vídeo" : "Sem vídeo"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Paperclip aria-hidden className="size-3.5" />
                {lesson.attachments.length} {lesson.attachments.length === 1 ? "material" : "materiais"}
              </span>
            </span>
          </span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && <LessonEditor courseId={courseId} lesson={lesson} run={run} pending={pending} />}
    </li>
  );
}

function LessonEditor({ courseId, lesson, run, pending }: { courseId: string; lesson: CourseLesson; run: Run; pending: boolean }) {
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description ?? "");
  const dirty = title !== lesson.title || description !== (lesson.description ?? "");

  return (
    <div className="space-y-6 border-t border-hairline p-4">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateLessonAction(courseId, lesson.id, { title, description }));
        }}
      >
        <Field label="Título da aula" htmlFor={`t-${lesson.id}`}>
          <input id={`t-${lesson.id}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} className={inputClass} />
        </Field>
        <Field label="Descrição (opcional)" htmlFor={`d-${lesson.id}`}>
          <textarea id={`d-${lesson.id}`} value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={4000} className={textareaClass} />
        </Field>
        <Btn type="submit" size="sm" disabled={!dirty || pending}>
          Salvar aula
        </Btn>
      </form>

      <section aria-label="Vídeo da aula">
        <h4 className="mb-2 flex items-center gap-2 text-[0.84rem] font-semibold text-midnight">
          <Video aria-hidden className="size-4 text-purple" />
          Vídeo
        </h4>
        {lesson.videoName && (
          <div className="mb-3 space-y-3">
            <p className="flex items-center gap-2 rounded-tile bg-canvas px-3 py-2.5 text-[0.84rem] text-ink">
              <Video aria-hidden className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1 truncate">{lesson.videoName}</span>
            </p>
            {lesson.videoUrl && <video src={lesson.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-tile bg-midnight" />}
          </div>
        )}
        <div className="flex flex-wrap items-start gap-2">
          <FileUpload
            kind="video"
            bucket={COURSE_BUCKET}
            prepare={(f) => prepareUploadAction({ courseId, lessonId: lesson.id, kind: "video", fileName: f.name, size: f.size, mime: f.mime })}
            label={lesson.videoName ? "Trocar vídeo" : "Enviar vídeo"}
            icon={<Upload aria-hidden />}
            onUploaded={(f) => registerVideoAction(courseId, lesson.id, f.path, f.name)}
          />
          {lesson.videoName && (
            <ConfirmButton confirmLabel="Remover" pending={pending} onConfirm={() => run(() => removeVideoAction(courseId, lesson.id))}>
              Remover vídeo
            </ConfirmButton>
          )}
        </div>
        <p className="mt-2 text-[0.74rem] text-muted">MP4, WebM ou MOV, até {maxLabel}.</p>
      </section>

      <section aria-label="Materiais complementares">
        <h4 className="mb-2 flex items-center gap-2 text-[0.84rem] font-semibold text-midnight">
          <Paperclip aria-hidden className="size-4 text-purple" />
          Materiais complementares
        </h4>
        {lesson.attachments.length > 0 && (
          <ul className="mb-3 space-y-2">
            {lesson.attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 rounded-tile bg-canvas px-3 py-2.5 text-[0.84rem]">
                <FileText aria-hidden className="size-4 shrink-0 text-purple" />
                <span className="min-w-0 flex-1">
                  {a.url ? (
                    <a href={a.url} className="block truncate font-medium text-midnight hover:text-purple">
                      {a.name}
                    </a>
                  ) : (
                    <span className="block truncate font-medium text-midnight">{a.name}</span>
                  )}
                  <span className="text-[0.72rem] text-muted">{fileSize(a.sizeBytes)}</span>
                </span>
                <ConfirmButton confirmLabel="Remover" pending={pending} onConfirm={() => run(() => removeAttachmentAction(courseId, a.id))}>
                  <Trash2 aria-hidden />
                  <span className="sr-only">Remover {a.name}</span>
                </ConfirmButton>
              </li>
            ))}
          </ul>
        )}
        <FileUpload
          kind="attachment"
          bucket={COURSE_BUCKET}
          prepare={(f) => prepareUploadAction({ courseId, lessonId: lesson.id, kind: "attachment", fileName: f.name, size: f.size, mime: f.mime })}
          label="Anexar material"
          icon={<Paperclip aria-hidden />}
          onUploaded={(f) => registerAttachmentAction(courseId, lesson.id, f)}
        />
        <p className="mt-2 text-[0.74rem] text-muted">PDF, Word, PowerPoint, Excel, imagem, áudio ou ZIP, até {maxLabel} cada.</p>
      </section>

      <div className="flex justify-end border-t border-hairline pt-4">
        <ConfirmButton confirmLabel="Excluir aula" pending={pending} onConfirm={() => run(() => deleteLessonAction(courseId, lesson.id))}>
          <Trash2 aria-hidden />
          Excluir aula
        </ConfirmButton>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Liberação por aluno                                                                       */
/* ----------------------------------------------------------------------------------------- */

export function AccessCard({ courseId, students, totalLessons, published }: { courseId: string; students: CourseStudent[]; totalLessons: number; published: boolean }) {
  const { run, pending, result, setResult } = useAction();
  // a marca muda na hora; se a ação falhar, a tela volta ao valor real do servidor
  const [shown, setShown] = useOptimistic(students, (list, change: { id: string; on: boolean }) =>
    list.map((s) => (s.id === change.id ? { ...s, hasAccess: change.on } : s)),
  );
  const granted = shown.filter((s) => s.hasAccess).length;

  return (
    <Card>
      <CardHeader
        title="Alunos com acesso"
        icon={BookOpen}
        description={published ? "Marque quem pode estudar este curso." : "O curso está em rascunho: os alunos só o veem depois de publicado."}
        action={<Pill tone="purple">{granted} de {shown.length}</Pill>}
      />
      {students.length === 0 ? (
        <EmptyState size="inline" title="Nenhum aluno ativo" description="Cadastre alunos na área Alunos para poder liberar o curso." />
      ) : (
        <ul className="-mx-1 max-h-96 space-y-1 overflow-y-auto px-1">
          {shown.map((s) => (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-tile px-3 py-2.5 transition-colors hover:bg-canvas">
                <input
                  type="checkbox"
                  checked={s.hasAccess}
                  disabled={pending}
                  onChange={(e) => {
                    const on = e.target.checked;
                    run(async () => {
                      setShown({ id: s.id, on });
                      return setCourseAccessAction(courseId, s.id, on);
                    });
                  }}
                  className="size-4 accent-purple"
                />
                <Avatar src={s.photoUrl ?? undefined} initials={initialsOf(s.name)} size="sm" />
                <span className="min-w-0 flex-1 truncate text-[0.88rem] font-medium text-midnight">{s.name}</span>
                {s.hasAccess && totalLessons > 0 && (
                  <span className="shrink-0 text-[0.74rem] text-muted">
                    {s.done}/{totalLessons} aulas
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}
