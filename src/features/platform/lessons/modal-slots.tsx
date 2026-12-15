"use client";

import { useState } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Spinner } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { everyWeeksLabel, weekdayNames, type LessonSlot } from "@/lib/lessons";
import { Toast, useAction } from "../courses/use-action";
import { deleteSlotAction, saveSlotAction } from "./actions";
import { addAction, Chip, ConfirmAction, field, FormBox, ghostAction, Label, linkAction, Panel, PillGroup, primaryAction, RowCard, SectionLabel, useConflictHandler } from "./modal-ui";

/*
 * Aba "Horários fixos" do modal "Agendar aula" (visual de 09/12/2026): tira da semana com os dias
 * que têm aula e a lista dos horários. Só a camada visual: usa as mesmas ações de salvar e remover.
 * O cartão da ficha do aluno (`SlotsCard`) continua como era.
 */

type Draft = { weekday: number; startTime: string; durationMin: number; everyWeeks: number };

const durations = [30, 45, 60, 90, 120];
const frequencies = [1, 2, 3, 4];
/** semana de segunda a domingo, com o nome do dia por extenso */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const capitalized = (text: string) => text.replace(/^./, (c) => c.toUpperCase());
const pad = (n: number) => String(n).padStart(2, "0");

function endTime(start: string, durationMin: number) {
  const [h, m] = start.split(":").map(Number);
  const total = h * 60 + m + durationMin;
  return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
}

function SlotForm({ studentId, slotId, initial, nested = false, onDone }: { studentId: string; slotId: string | null; initial: Draft; nested?: boolean; onDone: () => void }) {
  const { run, pending, result, setResult } = useAction();
  const [draft, setDraft] = useState(initial);
  const dirty = slotId === null || JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const key = slotId ?? "novo";
  const onConflict = useConflictHandler();
  const durationOptions = durations.includes(draft.durationMin) ? durations : [...durations, draft.durationMin].sort((a, b) => a - b);

  return (
    <FormBox
      nested={nested}
      title={slotId ? "Editar horário" : "Novo horário"}
      icon={<CalendarClock aria-hidden />}
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveSlotAction(studentId, slotId, draft), onDone, onConflict);
      }}
    >
      <PillGroup label="Dia da semana" value={draft.weekday} onChange={(v) => set("weekday", v)} options={WEEK_ORDER.map((value) => ({ value, label: weekdayNames[value] }))} />
      <div className="max-w-[200px]">
        <Label htmlFor={`tm-${key}`}>Horário</Label>
        <input id={`tm-${key}`} type="time" required value={draft.startTime} onChange={(e) => set("startTime", e.target.value)} className={field} />
      </div>
      <PillGroup label="Duração" value={draft.durationMin} onChange={(v) => set("durationMin", v)} options={durationOptions.map((d) => ({ value: d, label: `${d} min` }))} />
      <PillGroup label="Frequência" value={draft.everyWeeks} onChange={(v) => set("everyWeeks", v)} options={frequencies.map((n) => ({ value: n, label: capitalized(everyWeeksLabel(n)) }))} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending || !dirty} className={primaryAction}>
          {pending && <Spinner />}
          Salvar horário
        </button>
        <button type="button" onClick={onDone} disabled={pending} className={ghostAction}>
          Cancelar
        </button>
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </FormBox>
  );
}

function SlotCard({ studentId, slot }: { studentId: string; slot: LessonSlot }) {
  const { run, pending, result, setResult } = useAction();
  const [editing, setEditing] = useState(false);

  return (
    <RowCard
      title={weekdayNames[slot.weekday]}
      subtitle={`${slot.startTime} – ${endTime(slot.startTime, slot.durationMin)} · ${capitalized(everyWeeksLabel(slot.everyWeeks))}`}
      chips={!slot.active ? <Chip tone="neutral">Pausado</Chip> : undefined}
      actions={
        <>
          <button type="button" disabled={pending} aria-expanded={editing} onClick={() => setEditing((v) => !v)} className={linkAction}>
            Editar
            <span className="sr-only"> horário de {weekdayNames[slot.weekday]}, {slot.startTime}</span>
          </button>
          <ConfirmAction label="Remover" confirmLabel="Sim, remover" icon={<Trash2 aria-hidden />} pending={pending} onConfirm={() => run(() => deleteSlotAction(studentId, slot.id))} />
        </>
      }
    >
      {editing && <SlotForm nested studentId={studentId} slotId={slot.id} initial={{ weekday: slot.weekday, startTime: slot.startTime, durationMin: slot.durationMin, everyWeeks: slot.everyWeeks }} onDone={() => setEditing(false)} />}
      <Toast result={result} onClose={() => setResult(null)} />
    </RowCard>
  );
}

/** Os sete dias da semana; os que têm aula ficam em lavanda. */
function WeekStrip({ slots }: { slots: LessonSlot[] }) {
  const withLesson = new Set(slots.filter((s) => s.active).map((s) => s.weekday));
  return (
    <div className="rounded-[14px] border border-[#e6e1f0] bg-white p-2">
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-1.5">
        {WEEK_ORDER.map((weekday) => {
          const has = withLesson.has(weekday);
          return (
            <li
              key={weekday}
              className={cn("grid h-11 place-items-center rounded-[10px] text-[0.86rem]", has ? "bg-[#e4dcfa] font-bold text-[#241b3a]" : "bg-[#f6f4fa] font-medium text-[#5a5370]")}
            >
              {weekdayNames[weekday]}
              <span className="sr-only">{has ? " (tem aula)" : " (sem aula)"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ModalSlots({ studentId, studentName, slots, startAdding = false }: { studentId: string; studentName: string; slots: LessonSlot[]; startAdding?: boolean }) {
  const [adding, setAdding] = useState(startAdding);
  const active = slots.filter((s) => s.active).length;
  // da segunda ao domingo, e por horário dentro do dia
  const sorted = [...slots].sort((a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime));

  return (
    <Panel
      id="horarios-fixos"
      title="Horários fixos"
      count={active === 1 ? "1 por semana" : `${active} por semana`}
      description="Dia, hora e frequência das aulas que se repetem."
      action={
        !adding && (
          <button type="button" onClick={() => setAdding(true)} className={addAction}>
            <Plus aria-hidden />
            Adicionar horário
          </button>
        )
      }
    >
      {adding && <SlotForm studentId={studentId} slotId={null} initial={{ weekday: 1, startTime: "18:00", durationMin: 60, everyWeeks: 1 }} onDone={() => setAdding(false)} />}
      <div className="space-y-6">
        <div>
          <SectionLabel>Semana de {studentName}</SectionLabel>
          <WeekStrip slots={slots} />
        </div>
        <div>
          <SectionLabel>Horários</SectionLabel>
          {sorted.length === 0 ? (
            !adding && (
              <div className="rounded-[14px] border border-dashed border-[#cdbdf5] bg-white px-4 py-8 text-center">
                <p className="font-semibold text-[#241b3a]">Nenhum horário ainda</p>
                <p className="mt-1 text-[0.86rem] text-[#5a5370]">Adicione o primeiro horário para o aluno ver a próxima aula.</p>
              </div>
            )
          ) : (
            <ul className="space-y-3">
              {sorted.map((slot) => (
                <SlotCard key={slot.id} studentId={studentId} slot={slot} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
}
