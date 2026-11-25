"use client";

import { Check, CircleCheck } from "lucide-react";
import { Btn } from "../components/ui";
import { setLessonDoneAction } from "./actions";
import { Toast, useAction } from "./use-action";

/** Marca ou desmarca a aula como concluída (grava o progresso do aluno no banco). */
export function LessonDoneButton({ courseId, lessonId, done }: { courseId: string; lessonId: string; done: boolean }) {
  const { run, pending, result, setResult } = useAction();
  return (
    <>
      <Btn
        variant={done ? "secondary" : "primary"}
        loading={pending}
        aria-pressed={done}
        onClick={() => run(() => setLessonDoneAction(courseId, lessonId, !done))}
      >
        {done ? <CircleCheck aria-hidden className="text-success" /> : <Check aria-hidden />}
        {done ? "Aula concluída" : "Marcar como concluída"}
      </Btn>
      <Toast result={result} onClose={() => setResult(null)} />
    </>
  );
}
