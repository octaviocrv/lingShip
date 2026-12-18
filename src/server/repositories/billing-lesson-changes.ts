import "server-only";
import type { LessonChange } from "@/lib/lessons";
import { createClient } from "../supabase/server";

type ChangeRow = {
  id: string;
  student_id: string;
  kind: LessonChange["kind"];
  slot_id: string | null;
  original_date: string | null;
  starts_at: string | null;
  duration_min: number | null;
  note: string | null;
  charged?: boolean;
};

const COLUMNS = "id, student_id, kind, slot_id, original_date, starts_at, duration_min, note, charged";

export const isMissingSchema = (error: { code?: string } | null | undefined) =>
  Boolean(error && ["42703", "42P01", "PGRST204", "PGRST205"].includes(error.code ?? ""));

export async function selectLessonChanges(
  supabase: Awaited<ReturnType<typeof createClient>>,
  studentId?: string,
): Promise<LessonChange[]> {
  const query = supabase.from("lesson_changes").select(COLUMNS);
  const { data, error } = await (studentId ? query.eq("student_id", studentId) : query);
  if (error) throw new Error("Não foi possível carregar as mudanças de aulas.");
  return ((data ?? []) as ChangeRow[]).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    kind: row.kind,
    slotId: row.slot_id,
    originalDate: row.original_date,
    startsAt: row.starts_at,
    durationMin: row.duration_min,
    note: row.note,
    charged: row.charged ?? false,
  }));
}
