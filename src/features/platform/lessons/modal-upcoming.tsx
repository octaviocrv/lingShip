"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, CalendarClock, CalendarDays, Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Spinner } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { addDays, dayLabel, hourLabel, isHappeningNow, localDate, localTime, weekdayOf, type Occurrence } from "@/lib/lessons";
import type { LessonConfig } from "@/server/repositories/lessons";
import { Toast, useAction } from "../courses/use-action";
import { addChangeAction, deleteChangeAction } from "./actions";
import { addAction, Chip, ConfirmAction, field, focus, FormBox, ghostAction, Label, linkAction, Panel, PillGroup, primaryAction, RowCard, SectionLabel, useConflictHandler } from "./modal-ui";

/*
 * Aba "Aula avulsa" do modal "Agendar aula" (visual de 09/12/2026): próximas aulas por semana,
 * com remarcar, cancelar e aula extra. É só a camada visual: usa as mesmas ações de sempre.
 * O cartão da ficha do aluno (`UpcomingCard`) continua como era.
 */

const durations = [30, 45, 60, 90, 120];
const INITIAL_VISIBLE = 3;
const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"] as const;

/** "Qua, 09 Dez" */
const dayTitle = (date: string) => `${WEEKDAYS[weekdayOf(date)]}, ${date.slice(8, 10)} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

/** início da semana (segunda-feira) de uma data */
const mondayOf = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7));
const weeksBetween = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / (7 * 86_400_000));

function weekLabel(date: string, today: string) {
  const diff = weeksBetween(mondayOf(date), mondayOf(today));
  return diff <= 0 ? "Esta semana" : diff === 1 ? "Próxima semana" : "Mais adiante";
}

type Run = ReturnType<typeof useAction>["run"];

function LessonCard({ studentId, occurrence: o, now, run, pending }: { studentId: string; occurrence: Occurrence; now: number; run: Run; pending: boolean }) {
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(localDate(o.start));
  const [time, setTime] = useState(localTime(o.start));
  const today = localDate(now);
  const day = localDate(o.start);
  const isToday = day === today;
  const isTomorrow = day === addDays(today, 1);
  const cancelled = o.kind === "cancelled";
  const live = !cancelled && isHappeningNow(o, now);
  const id = `${studentId}-${o.key}`;
  const onConflict = useConflictHandler();

  const chips = [
    isToday && <Chip key="day" tone="violet">Hoje</Chip>,
    isTomorrow && <Chip key="day" tone="violet">Amanhã</Chip>,
    live && <Chip key="live" tone="violet">Acontecendo agora</Chip>,
    // TODO: prévia visual. Ainda não existe confirmação de presença do aluno; quando existir, trocar pelo dado real.
    !live && !cancelled && isToday && (
      <span key="ok" title="Prévia: a confirmação do aluno ainda não existe, então este selo ainda não vale como dado." className="inline-flex h-7 items-center gap-1.5 rounded-full border border-dashed border-[#14532d]/50 bg-[#e4f4ed] px-3 text-[0.74rem] font-bold text-[#14532d]">
        <Check aria-hidden className="size-3.5" />
        Confirmada
        <span className="sr-only"> (prévia: ainda não há confirmação do aluno)</span>
      </span>
    ),
    o.kind === "moved" && <Chip key="moved" tone="amber">Remarcada</Chip>,
    o.kind === "extra" && <Chip key="extra" tone="violet">Aula extra</Chip>,
    cancelled && <Chip key="cancelled" tone="neutral">Cancelada</Chip>,
    cancelled && o.charged && <Chip key="charged" tone="amber">Sem reposição</Chip>,
  ].filter(Boolean);

  return (
    <RowCard
      title={dayTitle(day)}
      subtitle={`${localTime(o.start)} – ${localTime(o.end)}`}
      chips={chips.length ? chips : undefined}
      dim={cancelled}
      struck={cancelled}
      actions={
        <>
          {o.kind === "regular" && o.slotId && o.originalDate && (
            <>
              <button type="button" disabled={pending} aria-expanded={moving} aria-controls={`mv-${id}`} onClick={() => setMoving((v) => !v)} className={linkAction}>
                Remarcar
              </button>
              <ConfirmAction
                label="Cancelar"
                confirmLabel="Sim, cancelar"
                pending={pending}
                onConfirm={() => run(() => addChangeAction(studentId, { kind: "cancelled", slotId: o.slotId as string, originalDate: o.originalDate as string }))}
              />
            </>
          )}
          {(o.kind === "moved" || cancelled) && o.changeId && (
            <button type="button" disabled={pending} onClick={() => run(() => deleteChangeAction(studentId, o.changeId as string))} className={linkAction}>
              <RotateCcw aria-hidden />
              Voltar ao horário normal
            </button>
          )}
          {o.kind === "extra" && o.changeId && (
            <ConfirmAction label="Excluir" confirmLabel="Sim, excluir" icon={<Trash2 aria-hidden />} pending={pending} onConfirm={() => run(() => deleteChangeAction(studentId, o.changeId as string))} />
          )}
        </>
      }
    >
      {o.kind === "moved" && o.originalDate && <p className="mt-2 text-[0.8rem] text-[#5a5370]">Era {dayLabel(o.originalDate)}.</p>}
      {o.note && <p className="mt-2 whitespace-pre-line text-[0.86rem] text-[#5a5370]">{o.note}</p>}

      {moving && o.slotId && o.originalDate && (
        <FormBox
          id={`mv-${id}`}
          nested
          title="Remarcar aula"
          icon={<CalendarDays aria-hidden />}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addChangeAction(studentId, { kind: "moved", slotId: o.slotId as string, originalDate: o.originalDate as string, date, time }),
              () => setMoving(false),
              onConflict,
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`md-${id}`}>Nova data</Label>
              <input id={`md-${id}`} type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </div>
            <div>
              <Label htmlFor={`mt-${id}`}>Novo horário</Label>
              <input id={`mt-${id}`} type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={field} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pending} className={primaryAction}>
              {pending && <Spinner />}
              Remarcar
            </button>
            <button type="button" onClick={() => setMoving(false)} className={ghostAction}>
              Cancelar
            </button>
          </div>
        </FormBox>
      )}
    </RowCard>
  );
}

function ExtraForm({ studentId, today, onDone, onSaved }: { studentId: string; today: string; onDone: () => void; onSaved: (message: string) => void }) {
  const { run, pending, result, setResult } = useAction();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("18:00");
  const [durationMin, setDuration] = useState(60);
  const [note, setNote] = useState("");
  const onConflict = useConflictHandler();

  return (
    <FormBox
      title="Nova aula extra"
      icon={<CalendarClock aria-hidden />}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => addChangeAction(studentId, { kind: "extra", date, time, durationMin, note }),
          () => {
            onSaved(`Aula marcada para ${dayLabel(date)}, às ${hourLabel(time)}.`);
            onDone();
          },
          onConflict,
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="extra-date">Data</Label>
          <input id="extra-date" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </div>
        <div>
          <Label htmlFor="extra-time">Horário</Label>
          <input id="extra-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={field} />
        </div>
      </div>
      <PillGroup label="Duração" value={durationMin} onChange={setDuration} options={durations.map((d) => ({ value: d, label: `${d} min` }))} />
      <div>
        <Label htmlFor="extra-note">Orientação para o aluno (opcional)</Label>
        <textarea id="extra-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={cn(field, "h-auto resize-y py-2.5 leading-relaxed")} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className={primaryAction}>
          {pending && <Spinner />}
          Agendar aula avulsa
        </button>
        <button type="button" onClick={onDone} disabled={pending} className={ghostAction}>
          Cancelar
        </button>
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </FormBox>
  );
}

export function ModalUpcoming({ studentId, config, startAdding = false }: { studentId: string; config: LessonConfig; startAdding?: boolean }) {
  const { run, pending, result, setResult } = useAction();
  const [extra, setExtra] = useState(startAdding);
  const [showAll, setShowAll] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  // todas as aulas da janela de 60 dias (a contagem do cabeçalho é o total real)
  const list = config.upcoming;
  const scheduled = list.filter((o) => o.kind !== "cancelled").length;
  const visible = showAll ? list : list.slice(0, INITIAL_VISIBLE);
  const hidden = list.length - INITIAL_VISIBLE;
  const today = localDate(config.now);

  // agrupa em "Esta semana", "Próxima semana"... mantendo a ordem
  const groups: { label: string; items: Occurrence[] }[] = [];
  for (const o of visible) {
    const label = weekLabel(localDate(o.start), today);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(o);
    else groups.push({ label, items: [o] });
  }

  return (
    <Panel
      id="proximas-aulas"
      title="Próximas aulas"
      count={scheduled === 1 ? "1 agendada" : `${scheduled} agendadas`}
      description="Remarque, cancele ou marque uma aula extra."
      action={
        !extra && (
          <button type="button" onClick={() => { setConfirmation(""); setExtra(true); }} className={addAction}>
            <Plus aria-hidden />
            Aula extra
          </button>
        )
      }
    >
      {extra && <ExtraForm studentId={studentId} today={today} onDone={() => setExtra(false)} onSaved={setConfirmation} />}
      {confirmation && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-[12px] bg-[#e4f4ed] px-4 py-3 text-[0.86rem] font-semibold text-[#14532d]">
          <Check aria-hidden className="size-4 shrink-0" />
          {confirmation}
        </p>
      )}
      {list.length === 0 ? (
        !extra && (
          <div className="rounded-[14px] border border-dashed border-[#cdbdf5] bg-white px-4 py-8 text-center">
            <p className="font-semibold text-[#241b3a]">Nenhuma aula nos próximos dias</p>
            <p className="mt-1 text-[0.86rem] text-[#5a5370]">Cadastre um horário fixo ou marque uma aula extra.</p>
          </div>
        )
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.label}>
              <SectionLabel>{group.label}</SectionLabel>
              <ul className="space-y-3">
                {group.items.map((o) => (
                  <LessonCard key={o.key} studentId={studentId} occurrence={o} now={config.now} run={run} pending={pending} />
                ))}
              </ul>
            </div>
          ))}
          {hidden > 0 && (
            <div className="flex justify-center">
              <button type="button" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.86rem] font-semibold text-[#4c1fb0] hover:bg-[#ede7ff]", focus)}>
                {showAll ? "Ver menos" : `Ver mais ${hidden} ${hidden === 1 ? "aula" : "aulas"}`}
                {showAll ? <ArrowUp aria-hidden className="size-4" /> : <ArrowDown aria-hidden className="size-4" />}
              </button>
            </div>
          )}
        </div>
      )}
      <Toast result={result} onClose={() => setResult(null)} />
    </Panel>
  );
}
