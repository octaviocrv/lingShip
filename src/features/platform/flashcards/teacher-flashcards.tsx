"use client";

import { useState } from "react";
import { Layers } from "lucide-react";
import { flashcardCategoryLabel, reviewStepLabel, type Flashcard, type FlashcardCategory } from "@/domain/types";
import { dateBR } from "@/lib/format";
import type { StudentFlashcards } from "@/server/repositories/flashcards";
import { Btn, Card, CardHeader, Pill } from "../components/ui";
import { inputClass, textareaClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { deleteFlashcardAction, restartFlashcardAction, saveFlashcardAction, setFlashcardStatusAction } from "./actions";

type SessionOption = { id: string; label: string };

/** Aba "Revisão" da ficha do aluno: cartões de revisão espaçada que a professora cria e acompanha. */
export function FlashcardsTab({ studentId, data, sessions }: { studentId: string; data: StudentFlashcards; sessions: SessionOption[] }) {
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<"all" | "due" | "paused">("all");

  if (data.pendingMigration) {
    return (
      <Card>
        <CardHeader title="Revisão espaçada" icon={Layers} />
        <p className="text-sm leading-relaxed text-muted">
          A tela está pronta, mas as tabelas da revisão espaçada ainda não existem no banco. Aplique a migração
          <code className="mx-1 rounded bg-surface px-1.5 py-0.5 text-[0.8rem]">20261201000000_revisao_espacada.sql</code>
          para criar cartões para este aluno.
        </p>
      </Card>
    );
  }

  const active = data.cards.filter((c) => c.status === "active");
  const due = active.filter((c) => c.dueOn <= data.today);
  const shown = filter === "due" ? due : filter === "paused" ? data.cards.filter((c) => c.status === "paused") : data.cards;
  const rate = data.stats.attempts ? Math.round((data.stats.good / data.stats.attempts) * 100) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Cartões ativos" value={active.length} hint={`${data.cards.length - active.length} pausado(s)`} />
        <Stat label="Para revisar hoje" value={due.length} hint="Inclui os atrasados." />
        <Stat label="Lembrou (30 dias)" value={rate === null ? "—" : `${rate}%`} hint={`${data.stats.attempts} resposta(s) no período.`} />
      </div>

      <Card>
        <CardHeader
          title="Cartões de revisão"
          icon={Layers}
          description="Vocabulário, expressões e estruturas para o aluno revisar entre os encontros. Cartão novo entra na revisão de hoje; cada resposta do aluno muda a próxima data (1, 3, 7, 14 e 30 dias)."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="sm" variant="soft" onClick={() => setCreating((v) => !v)} aria-expanded={creating}>
            {creating ? "Cancelar" : "Novo cartão"}
          </Btn>
          <div role="group" aria-label="Filtrar cartões" className="ml-auto flex gap-1">
            {([["all", "Todos"], ["due", "Para hoje"], ["paused", "Pausados"]] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`cursor-pointer rounded-full px-3 py-1.5 text-[0.78rem] font-semibold ${filter === key ? "bg-midnight text-snow" : "bg-surface text-purple"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {creating && <CardForm studentId={studentId} sessions={sessions} onSaved={() => setCreating(false)} />}
        {shown.length === 0 ? (
          <p className="mt-5 text-sm text-muted">{data.cards.length ? "Nenhum cartão neste filtro." : "Nenhum cartão criado para este aluno ainda."}</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {shown.map((card) => (
              <CardItem key={card.id} card={card} studentId={studentId} sessions={sessions} today={data.today} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint: string }) {
  return (
    <Card as="div" className="lg:p-5">
      <p className="text-[0.8rem] text-muted">{label}</p>
      <p className="text-[1.45rem] font-semibold text-midnight">{value}</p>
      <p className="mt-1 text-[0.76rem] text-muted">{hint}</p>
    </Card>
  );
}

function CardItem({ card, studentId, sessions, today }: { card: Flashcard; studentId: string; sessions: SessionOption[]; today: string }) {
  const { run, pending, result, setResult } = useAction();
  const [editing, setEditing] = useState(false);
  const session = sessions.find((s) => s.id === card.sessionId);
  const late = card.status === "active" && card.dueOn < today;
  return (
    <li className="rounded-tile border border-hairline p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-midnight">{card.front}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink">{card.back}</p>
          {card.example && <p className="mt-1 text-sm italic text-muted">{card.example}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone="purple">{flashcardCategoryLabel[card.category]}</Pill>
          {card.status === "paused" ? <Pill tone="neutral">Pausado</Pill> : <Pill tone={late ? "warning" : card.dueOn === today ? "orange" : "success"}>{card.dueOn <= today ? (late ? `Atrasado desde ${dateBR(card.dueOn)}` : "Para hoje") : `Próxima: ${dateBR(card.dueOn)}`}</Pill>}
        </div>
      </div>
      <p className="mt-2 text-[0.76rem] text-muted">
        Etapa: {reviewStepLabel(card.step)}
        {card.lastReviewedAt && ` · última resposta em ${dateBR(card.lastReviewedAt)}`}
        {session && ` · do encontro ${session.label}`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn size="sm" variant="secondary" disabled={pending} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? "Fechar edição" : "Editar"}
        </Btn>
        <Btn size="sm" variant="secondary" loading={pending} onClick={() => run(() => setFlashcardStatusAction(studentId, card.id, card.status === "active" ? "paused" : "active"))}>
          {card.status === "active" ? "Pausar" : "Retomar"}
        </Btn>
        {card.step > 0 && (
          <Btn size="sm" variant="ghost" disabled={pending} onClick={() => run(() => restartFlashcardAction(studentId, card.id))}>
            Recomeçar agenda
          </Btn>
        )}
        <Btn size="sm" variant="ghost" disabled={pending} onClick={() => { if (window.confirm("Excluir este cartão e o histórico de respostas dele? Esta ação não pode ser desfeita.")) run(() => deleteFlashcardAction(studentId, card.id)); }}>
          Excluir
        </Btn>
      </div>
      {editing && <CardForm studentId={studentId} sessions={sessions} card={card} onSaved={() => setEditing(false)} />}
      <Toast result={result} onClose={() => setResult(null)} />
    </li>
  );
}

function CardForm({ studentId, sessions, card, onSaved }: { studentId: string; sessions: SessionOption[]; card?: Flashcard; onSaved: () => void }) {
  const { run, pending, result, setResult } = useAction();
  const prefix = card ? `card-${card.id}` : "card-new";
  return (
    <form
      className="mt-4 space-y-3 rounded-tile bg-canvas/50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const value = (k: string) => String(f.get(k) ?? "");
        run(
          () => saveFlashcardAction(studentId, card?.id ?? null, { front: value("front"), back: value("back"), example: value("example"), category: value("category") as FlashcardCategory, sessionId: value("sessionId") }),
          onSaved,
        );
      }}
    >
      <label htmlFor={`${prefix}-front`} className="block text-sm text-ink">
        Frente (o que o aluno vê primeiro)
        <input id={`${prefix}-front`} name="front" required maxLength={500} defaultValue={card?.front} className={inputClass} />
      </label>
      <label htmlFor={`${prefix}-back`} className="block text-sm text-ink">
        Verso (significado, tradução ou explicação)
        <textarea id={`${prefix}-back`} name="back" required maxLength={2000} rows={3} defaultValue={card?.back} className={textareaClass} />
      </label>
      <label htmlFor={`${prefix}-example`} className="block text-sm text-ink">
        Exemplo de uso (opcional)
        <input id={`${prefix}-example`} name="example" maxLength={1000} defaultValue={card?.example ?? ""} className={inputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor={`${prefix}-category`} className="block text-sm text-ink">
          Categoria
          <select id={`${prefix}-category`} name="category" defaultValue={card?.category ?? "vocabulary"} className={inputClass}>
            {Object.entries(flashcardCategoryLabel).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label htmlFor={`${prefix}-session`} className="block text-sm text-ink">
          Encontro de origem (opcional)
          <select id={`${prefix}-session`} name="sessionId" defaultValue={card?.sessionId ?? ""} className={inputClass}>
            <option value="">Sem vínculo</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>
      <Btn size="sm" type="submit" loading={pending}>{card ? "Salvar cartão" : "Criar cartão"}</Btn>
      <Toast result={result} onClose={() => setResult(null)} />
    </form>
  );
}
