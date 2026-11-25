"use client";

import { useState } from "react";
import { CalendarClock, Check, Copy, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { dayLabel, everyWeeksLabel, hourLabel, localDate, localTime, weekdayNames, type LessonSlot, type Occurrence } from "@/lib/lessons";
import type { LessonConfig } from "@/server/repositories/lessons";
import { Btn, Card, CardHeader } from "../components/ui";
import { ConfirmButton } from "../courses/confirm-button";
import { inputClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { addChangeAction, deleteChangeAction, deleteSlotAction, saveLessonLinkAction, saveSlotAction } from "./actions";
import { OccurrenceBadges, whenText } from "./lesson-card";

const selectClass = `${inputClass} cursor-pointer`;
const durations = [30, 45, 60, 90, 120];
const frequencies = [1, 2, 3, 4];

const plannerSections = [
  ["dates", "Aula avulsa e próximas datas"],
  ["slots", "Horários fixos"],
  ["link", "Link da aula"],
] as const;

export function LessonPlanner({ studentId, config, initialSection }: { studentId: string; config: LessonConfig; initialSection: "dates" | "link" }) {
  const [section, setSection] = useState<(typeof plannerSections)[number][0]>(initialSection);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">O horário salvo aparece em Minhas aulas do aluno. Cadastre o link do Google Meet para ele poder entrar.</p>
      <nav aria-label="Configuração da agenda" className="flex flex-wrap gap-2">
        {plannerSections.map(([key, title]) => (
          <Btn key={key} size="sm" variant={key === section ? "soft" : "secondary"} aria-pressed={key === section} onClick={() => setSection(key)}>{title}</Btn>
        ))}
      </nav>
      {section === "dates" && <UpcomingCard studentId={studentId} config={config} startAdding={!config.upcoming.length} />}
      {section === "slots" && <SlotsCard studentId={studentId} slots={config.slots} startAdding={!config.slots.length} />}
      {section === "link" && <LinkCard studentId={studentId} config={config} />}
    </div>
  );
}

/** Aba "Aulas" da ficha: link do Meet, horários fixos e mudanças pontuais. Tudo numa tela. */
export function LessonsTab({ studentId, config }: { studentId: string; config: LessonConfig }) {
  return (
    <div className="space-y-6">
      <LinkCard studentId={studentId} config={config} />
      <SlotsCard studentId={studentId} slots={config.slots} />
      <UpcomingCard studentId={studentId} config={config} />
    </div>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Link do Meet                                                                              */
/* ----------------------------------------------------------------------------------------- */

function LinkCard({ studentId, config }: { studentId: string; config: LessonConfig }) {
  const { run, pending, result, setResult } = useAction();
  const [url, setUrl] = useState(config.meetUrl ?? "");
  const [copied, setCopied] = useState(false);
  const dirty = url.trim() !== (config.meetUrl ?? "");
  const address = config.slug ? routes.lesson(config.slug) : null;

  return (
    <Card>
      <CardHeader title="Link da aula" icon={Link2} description="Crie a reunião no Google Agenda (com repetição) e cole o link aqui. Quando precisar trocar, é só substituir." />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveLessonLinkAction(studentId, url));
        }}
      >
        <Field label="Link do Google Meet" htmlFor="meet-url">
          <input id="meet-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="meet.google.com/abc-defg-hij" inputMode="url" autoComplete="off" className={inputClass} />
        </Field>
        <Btn type="submit" loading={pending} disabled={!dirty}>
          {pending ? "Salvando" : "Salvar link"}
        </Btn>
      </form>

      {address && (
        <div className="mt-5 rounded-tile bg-canvas p-4">
          <p className="text-[0.8rem] font-semibold text-midnight">Endereço do aluno na plataforma</p>
          <p className="mt-1 break-all font-mono text-[0.84rem] text-ink">{address}</p>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">O aluno precisa entrar na plataforma e é levado ao Meet. O botão da área dele já usa este endereço.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${window.location.origin}${address}`);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2500);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? "Copiado" : "Copiar endereço"}
            </Btn>
            {config.meetUrl && (
              <a href={address} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full px-4 text-[0.8rem] font-semibold text-purple hover:bg-surface">
                <ExternalLink aria-hidden className="size-4" />
                Testar o link
              </a>
            )}
          </div>
        </div>
      )}
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Horários fixos                                                                            */
/* ----------------------------------------------------------------------------------------- */

type SlotDraft = { weekday: number; startTime: string; durationMin: number; everyWeeks: number };

function SlotsCard({ studentId, slots, startAdding = false }: { studentId: string; slots: LessonSlot[]; startAdding?: boolean }) {
  const [adding, setAdding] = useState(startAdding);
  return (
    <Card>
      <CardHeader
        title="Horários fixos"
        icon={CalendarClock}
        description="Dia, hora, duração e frequência. Pode ter mais de um por semana. O horário é o de Brasília."
        action={
          !adding && (
            <Btn size="sm" variant="soft" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Adicionar horário
            </Btn>
          )
        }
      />
      {slots.length === 0 && !adding && <EmptyState size="inline" icon={CalendarClock} title="Nenhum horário ainda" description="Adicione o primeiro horário para o aluno ver a próxima aula." />}
      <ul className="space-y-3">
        {slots.map((s) => (
          <li key={s.id}>
            <SlotForm studentId={studentId} slotId={s.id} initial={{ weekday: s.weekday, startTime: s.startTime, durationMin: s.durationMin, everyWeeks: s.everyWeeks }} />
          </li>
        ))}
        {adding && (
          <li>
            <SlotForm studentId={studentId} slotId={null} initial={{ weekday: 1, startTime: "18:00", durationMin: 60, everyWeeks: 1 }} onDone={() => setAdding(false)} />
          </li>
        )}
      </ul>
    </Card>
  );
}

function SlotForm({ studentId, slotId, initial, onDone }: { studentId: string; slotId: string | null; initial: SlotDraft; onDone?: () => void }) {
  const { run, pending, result, setResult } = useAction();
  const [draft, setDraft] = useState(initial);
  const dirty = slotId === null || JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof SlotDraft>(key: K, value: SlotDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const durationOptions = durations.includes(draft.durationMin) ? durations : [...durations, draft.durationMin].sort((a, b) => a - b);

  return (
    <form
      className="grid gap-3 rounded-tile border border-hairline p-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_0.8fr_1.2fr_auto] lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveSlotAction(studentId, slotId, draft), onDone);
      }}
    >
      <Field label="Dia da semana" htmlFor={`wd-${slotId ?? "novo"}`}>
        <select id={`wd-${slotId ?? "novo"}`} value={draft.weekday} onChange={(e) => set("weekday", Number(e.target.value))} className={selectClass}>
          {weekdayNames.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Horário" htmlFor={`tm-${slotId ?? "novo"}`}>
        <input id={`tm-${slotId ?? "novo"}`} type="time" required value={draft.startTime} onChange={(e) => set("startTime", e.target.value)} className={inputClass} />
      </Field>
      <Field label="Duração" htmlFor={`du-${slotId ?? "novo"}`}>
        <select id={`du-${slotId ?? "novo"}`} value={draft.durationMin} onChange={(e) => set("durationMin", Number(e.target.value))} className={selectClass}>
          {durationOptions.map((d) => (
            <option key={d} value={d}>
              {d} min
            </option>
          ))}
        </select>
      </Field>
      <Field label="Frequência" htmlFor={`fr-${slotId ?? "novo"}`}>
        <select id={`fr-${slotId ?? "novo"}`} value={draft.everyWeeks} onChange={(e) => set("everyWeeks", Number(e.target.value))} className={selectClass}>
          {frequencies.map((n) => (
            <option key={n} value={n}>
              {everyWeeksLabel(n).replace(/^./, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1">
        <Btn type="submit" size="sm" loading={pending} disabled={!dirty}>
          Salvar
        </Btn>
        {slotId === null ? (
          <Btn size="sm" variant="ghost" onClick={onDone} disabled={pending}>
            Cancelar
          </Btn>
        ) : (
          <ConfirmButton confirmLabel="Sim, remover" pending={pending} onConfirm={() => run(() => deleteSlotAction(studentId, slotId))}>
            <Trash2 aria-hidden />
            <span className="sr-only">Remover horário</span>
          </ConfirmButton>
        )}
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </form>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Próximas aulas: remarcar, cancelar, aula extra                                            */
/* ----------------------------------------------------------------------------------------- */

function UpcomingCard({ studentId, config, startAdding = false }: { studentId: string; config: LessonConfig; startAdding?: boolean }) {
  const { run, pending, result, setResult } = useAction();
  const [extra, setExtra] = useState(startAdding);
  const [confirmation, setConfirmation] = useState("");
  const list = config.upcoming.slice(0, 10);

  return (
    <Card>
      <CardHeader
        title="Próximas aulas"
        description="Marque uma aula para uma data específica ou ajuste uma das próximas aulas. Os horários são de Brasília."
        action={
          !extra && (
            <Btn size="sm" variant="soft" onClick={() => { setConfirmation(""); setExtra(true); }}>
              <Plus aria-hidden />
              Aula extra
            </Btn>
          )
        }
      />
      {extra && <ExtraForm studentId={studentId} today={localDate(config.now)} onDone={() => setExtra(false)} onSaved={setConfirmation} />}
      {confirmation && <p role="status" className="mb-3 rounded-tile bg-success-soft p-3 text-sm">{confirmation}</p>}
      {list.length === 0 ? (
        !extra && <EmptyState size="inline" title="Nenhuma aula nos próximos dias" description="Cadastre um horário fixo ou marque uma aula extra." />
      ) : (
        <ul className="space-y-2.5">
          {list.map((o) => (
            <OccurrenceRow key={o.key} studentId={studentId} occurrence={o} now={config.now} run={run} pending={pending} />
          ))}
        </ul>
      )}
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}

type Run = ReturnType<typeof useAction>["run"];

function OccurrenceRow({ studentId, occurrence: o, now, run, pending }: { studentId: string; occurrence: Occurrence; now: number; run: Run; pending: boolean }) {
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(localDate(o.start));
  const [time, setTime] = useState(localTime(o.start));
  const today = localDate(now);

  return (
    <li className="rounded-tile border border-hairline p-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className={cn("min-w-0 flex-1 text-[0.9rem] font-semibold text-midnight", o.kind === "cancelled" && "text-muted line-through")}>
          {whenText(o.start, now)}
          <span className="ml-2 text-[0.76rem] font-normal text-muted">
            {hourLabel(localTime(o.start))} às {hourLabel(localTime(o.end))}
          </span>
        </span>
        <span className="flex gap-1.5">
          <OccurrenceBadges occurrence={o} now={now} />
        </span>
        <span className="flex flex-wrap items-center gap-1">
          {o.kind === "regular" && o.slotId && o.originalDate && (
            <>
              <Btn size="sm" variant="ghost" disabled={pending} onClick={() => setMoving((v) => !v)} aria-expanded={moving}>
                Remarcar
              </Btn>
              <ConfirmButton
                confirmLabel="Sim, cancelar"
                pending={pending}
                onConfirm={() => run(() => addChangeAction(studentId, { kind: "cancelled", slotId: o.slotId as string, originalDate: o.originalDate as string }))}
              >
                Cancelar aula
              </ConfirmButton>
            </>
          )}
          {(o.kind === "moved" || o.kind === "cancelled") && o.changeId && (
            <Btn size="sm" variant="ghost" disabled={pending} onClick={() => run(() => deleteChangeAction(studentId, o.changeId as string))}>
              Voltar ao horário normal
            </Btn>
          )}
          {o.kind === "extra" && o.changeId && (
            <ConfirmButton confirmLabel="Sim, excluir" pending={pending} onConfirm={() => run(() => deleteChangeAction(studentId, o.changeId as string))}>
              <Trash2 aria-hidden />
              Excluir
            </ConfirmButton>
          )}
        </span>
      </div>
      {o.kind === "moved" && o.originalDate && <p className="mt-1 text-[0.76rem] text-muted">Era {dayLabel(o.originalDate)}.</p>}
      {o.note && <p className="mt-1 whitespace-pre-line text-sm text-muted">{o.note}</p>}
      {moving && o.slotId && o.originalDate && (
        <form
          className="mt-3 flex flex-wrap items-end gap-3 rounded-tile bg-canvas p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addChangeAction(studentId, { kind: "moved", slotId: o.slotId as string, originalDate: o.originalDate as string, date, time }),
              () => setMoving(false),
            );
          }}
        >
          <Field label="Nova data" htmlFor={`md-${o.key}`}>
            <input id={`md-${o.key}`} type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Novo horário" htmlFor={`mt-${o.key}`}>
            <input id={`mt-${o.key}`} type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
          </Field>
          <Btn type="submit" size="sm" loading={pending}>
            Remarcar
          </Btn>
          <Btn size="sm" variant="ghost" onClick={() => setMoving(false)}>
            Cancelar
          </Btn>
        </form>
      )}
    </li>
  );
}

function ExtraForm({ studentId, today, onDone, onSaved }: { studentId: string; today: string; onDone: () => void; onSaved: (message: string) => void }) {
  const { run, pending, result, setResult } = useAction();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("18:00");
  const [durationMin, setDuration] = useState(60);
  const [note, setNote] = useState("");

  return (
    <form
      className="mb-4 flex flex-wrap items-end gap-3 rounded-tile bg-canvas p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addChangeAction(studentId, { kind: "extra", date, time, durationMin, note }), () => {
          onSaved(`Aula marcada para ${dayLabel(date)}, às ${hourLabel(time)}.`);
          onDone();
        });
      }}
    >
      <Field label="Data" htmlFor="extra-date">
        <input id="extra-date" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Horário" htmlFor="extra-time">
        <input id="extra-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Duração" htmlFor="extra-dur">
        <select id="extra-dur" value={durationMin} onChange={(e) => setDuration(Number(e.target.value))} className={selectClass}>
          {durations.map((d) => (
            <option key={d} value={d}>
              {d} min
            </option>
          ))}
        </select>
      </Field>
      <Field label="Orientação para o aluno (opcional)" htmlFor="extra-note">
        <textarea id="extra-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </Field>
      <Btn type="submit" size="sm" loading={pending}>
        Agendar aula avulsa
      </Btn>
      <Btn size="sm" variant="ghost" onClick={onDone} disabled={pending}>
        Cancelar
      </Btn>
      <Toast result={result} onClose={() => setResult(null)} />
    </form>
  );
}
