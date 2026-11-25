"use client";
import { useActionState, type ReactNode } from "react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Btn } from "../components/ui";

export function FinanceForm({ action, children, submit, end }: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>; children: ReactNode; submit: string; end?: string
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  return <form action={dispatch} className="mt-4 space-y-4">
    <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">{children}</fieldset>
    <div className="flex flex-wrap gap-2"><Btn type="submit" loading={pending}>{submit}</Btn>
      {end && <Btn type="submit" name="intent" value="end" variant="secondary" disabled={pending}
        onClick={e=>{if (!window.confirm("Encerrar a partir da competência informada? O histórico será preservado.")) e.preventDefault();}}>{end}</Btn>}</div>
    <ActionFeedback state={state}/>
  </form>;
}

