import "server-only";
import { backendMode } from "@/config/env";
import type { Flashcard, FlashcardCategory, FlashcardStatus, ReviewStats } from "@/domain/types";
import { localDate } from "@/lib/lessons";
import { createClient } from "../supabase/server";
import { isMissingSchema } from "./lessons";

/**
 * Revisão espaçada. Lê com o RLS de quem está logado: a professora vê os cartões de qualquer
 * aluno (inclusive pausados); o aluno só os próprios ATIVOS. Enquanto a migração
 * 20261201000000_revisao_espacada não estiver aplicada, devolve `pendingMigration: true`.
 */

type CardRow = {
  id: string;
  student_id: string;
  session_id: string | null;
  front: string;
  back: string;
  example: string | null;
  category: FlashcardCategory;
  status: FlashcardStatus;
  step: number;
  due_on: string;
  last_reviewed_at: string | null;
  created_at: string;
};

const CARD_COLUMNS = "id, student_id, session_id, front, back, example, category, status, step, due_on, last_reviewed_at, created_at";

const toCard = (r: CardRow): Flashcard => ({
  id: r.id,
  studentId: r.student_id,
  sessionId: r.session_id,
  front: r.front,
  back: r.back,
  example: r.example,
  category: r.category,
  status: r.status,
  step: r.step,
  dueOn: r.due_on,
  lastReviewedAt: r.last_reviewed_at,
  createdAt: r.created_at,
});

const emptyStats: ReviewStats = { attempts: 0, good: 0, again: 0 };

async function statsOf(supabase: Awaited<ReturnType<typeof createClient>>, studentId: string): Promise<ReviewStats> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await supabase.from("review_attempts").select("result").eq("student_id", studentId).gte("reviewed_at", since).limit(5000);
  const rows = (data ?? []) as { result: "again" | "good" }[];
  const good = rows.filter((r) => r.result === "good").length;
  return { attempts: rows.length, good, again: rows.length - good };
}

/** Cartões de um aluno para a professora (ativos e pausados) + resumo das respostas. */
export type StudentFlashcards = { pendingMigration: boolean; today: string; cards: Flashcard[]; stats: ReviewStats };

export async function getStudentFlashcards(studentId: string): Promise<StudentFlashcards> {
  const today = localDate(Date.now());
  if (backendMode !== "supabase") return { pendingMigration: false, today, cards: [], stats: emptyStats };
  const supabase = await createClient();
  const { data, error } = await supabase.from("flashcards").select(CARD_COLUMNS).eq("student_id", studentId).order("created_at", { ascending: false });
  if (isMissingSchema(error)) return { pendingMigration: true, today, cards: [], stats: emptyStats };
  if (error) throw new Error("Não foi possível carregar os cartões de revisão.");
  return { pendingMigration: false, today, cards: ((data ?? []) as CardRow[]).map(toCard), stats: await statsOf(supabase, studentId) };
}

/** Revisão do aluno logado: cartões para hoje (vencidos inclusive) e o que vem depois. */
export type MyReview = {
  pendingMigration: boolean;
  today: string;
  /** para revisar hoje, mais antigos primeiro */
  due: Flashcard[];
  /** total de cartões ativos */
  total: number;
  /** próxima data com revisão, quando não há nada para hoje */
  nextDueOn: string | null;
  stats: ReviewStats;
};

export async function getMyReview(studentId: string | null): Promise<MyReview> {
  const today = localDate(Date.now());
  const empty: MyReview = { pendingMigration: false, today, due: [], total: 0, nextDueOn: null, stats: emptyStats };
  if (backendMode !== "supabase" || !studentId) return empty;
  const supabase = await createClient();
  const { data, error } = await supabase.from("flashcards").select(CARD_COLUMNS).eq("student_id", studentId).order("due_on").order("created_at");
  if (isMissingSchema(error)) return { ...empty, pendingMigration: true };
  if (error) throw new Error("Não foi possível carregar a revisão.");
  const cards = ((data ?? []) as CardRow[]).map(toCard).filter((c) => c.status === "active");
  const due = cards.filter((c) => c.dueOn <= today);
  return {
    pendingMigration: false,
    today,
    due,
    total: cards.length,
    nextDueOn: due.length ? null : (cards[0]?.dueOn ?? null),
    stats: await statsOf(supabase, studentId),
  };
}
