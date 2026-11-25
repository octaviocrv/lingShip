"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Layers, RotateCcw, ThumbsUp } from "lucide-react";
import { EmptyState, Notice } from "@/components/feedback";
import { flashcardCategoryLabel, type Flashcard, type ReviewResult } from "@/domain/types";
import { dateBR } from "@/lib/format";
import type { MyReview } from "@/server/repositories/flashcards";
import { Btn, Card, PageHeader, Pill, ProgressBar } from "../components/ui";
import { reviewFlashcardAction } from "./actions";

/**
 * Revisão do dia: um cartão por vez. O aluno lê a frente, vira o cartão e se avalia.
 * "De novo" volta o cartão para amanhã; "Lembrei" avança a agenda (1, 3, 7, 14 e 30 dias).
 */
export function StudentReview({ review }: { review: MyReview }) {
  const [queue] = useState<Flashcard[]>(review.due);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState({ good: 0, again: 0 });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const header = <PageHeader title="Revisão" description="Cartões de vocabulário, expressões e estruturas preparados pela Vanessa para você revisar entre os encontros." />;

  if (review.pendingMigration) {
    return (
      <>
        {header}
        <EmptyState icon={Layers} title="A revisão ainda está sendo preparada" description="Em breve seus cartões de revisão aparecem aqui." />
      </>
    );
  }

  if (!queue.length) {
    return (
      <>
        {header}
        <EmptyState
          icon={CheckCircle2}
          title={review.total ? "Nada para revisar hoje" : "Nenhum cartão por enquanto"}
          description={review.total ? (review.nextDueOn ? `Sua próxima revisão é em ${dateBR(review.nextDueOn)}.` : "Volte amanhã.") : "Quando a Vanessa criar cartões para você, eles aparecem aqui."}
        />
      </>
    );
  }

  const card = queue[index];
  if (!card) {
    return (
      <>
        {header}
        <Card className="text-center">
          <CheckCircle2 aria-hidden className="mx-auto size-10 text-success" />
          <p className="mt-3 font-serif text-[1.35rem] font-semibold text-midnight">Revisão de hoje concluída</p>
          <p className="mt-2 text-[0.9rem] text-muted">
            {tally.good} lembrado(s) e {tally.again} para rever amanhã.
          </p>
        </Card>
      </>
    );
  }

  const answer = (result: ReviewResult) =>
    start(async () => {
      setError(null);
      try {
        const r = await reviewFlashcardAction(card.id, result);
        if (!r.ok) return setError(r.message);
        setTally((t) => ({ ...t, [result]: t[result] + 1 }));
        setFlipped(false);
        setIndex((i) => i + 1);
      } catch {
        setError("Não foi possível registrar a resposta. Tente de novo.");
      }
    });

  return (
    <>
      {header}
      <div className="mx-auto max-w-2xl space-y-4">
        <ProgressBar value={index} max={queue.length} label={`Cartão ${index + 1} de ${queue.length}`} />
        <Card className="min-h-64">
          <div className="flex items-center justify-between gap-2">
            <Pill tone="purple">{flashcardCategoryLabel[card.category]}</Pill>
            <span className="text-[0.78rem] text-muted">
              {index + 1} de {queue.length}
            </span>
          </div>
          <p className="mt-6 text-center font-serif text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] font-semibold leading-snug text-midnight">{card.front}</p>
          {flipped ? (
            <div className="mt-6 border-t border-hairline pt-6 text-center">
              <p className="whitespace-pre-line text-[1rem] leading-relaxed text-ink">{card.back}</p>
              {card.example && <p className="mt-3 text-[0.9rem] italic text-muted">{card.example}</p>}
            </div>
          ) : (
            <p className="mt-6 text-center text-[0.84rem] text-muted">Pense na resposta antes de virar o cartão.</p>
          )}
        </Card>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-wrap justify-center gap-3">
          {flipped ? (
            <>
              <Btn variant="secondary" loading={pending} onClick={() => answer("again")}>
                <RotateCcw aria-hidden />
                De novo
              </Btn>
              <Btn loading={pending} onClick={() => answer("good")}>
                <ThumbsUp aria-hidden />
                Lembrei
              </Btn>
            </>
          ) : (
            <Btn onClick={() => setFlipped(true)}>Mostrar resposta</Btn>
          )}
        </div>
      </div>
    </>
  );
}
