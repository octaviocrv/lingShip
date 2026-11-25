import Link from "next/link";
import { ArrowUpRight, Camera, Quote } from "lucide-react";
import { referenceKindLabel, type Milestone, type Production, type StudentMedia, type StudyReference } from "@/domain/types";
import { routes } from "@/config/routes";
import { dateBR, monthLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { JourneySession } from "@/server/repositories/journey";
import { OpenCue, Pill } from "../../components/ui";
import { formOf, type ReferenceThread, type Theme, type RepertoireRow, HANDWRITTEN } from "./insights";
import { PhotoGallery } from "./photo-gallery";
import { ProductionCard, ReferenceChip, referenceIcon } from "./production-card";

/* Endereços das abas -------------------------------------------------------------------------- */

export type JourneyView = "visao" | "linguagem" | "antes" | "encontros" | "producoes" | "caderno" | "leituras";

export function journeyHref(view: JourneyView, params: Record<string, string | undefined> = {}, hash?: string) {
  const qs = new URLSearchParams();
  if (view !== "visao") qs.set("ver", view);
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const query = qs.toString();
  return `${routes.platform.student.journey}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

export const sessionAnchor = (date: string) => `encontro-${date}`;

const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const monthLong = (ym: string) => `${MONTHS_LONG[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;

/* Repertório ----------------------------------------------------------------------------------- */

/**
 * Que formas de produção aparecem em cada mês. Mostra o repertório se abrindo ao longo do tempo
 * (de fala e escrita para reconto, argumentação, história...), sem transformar isso em pontuação.
 */
export function RepertoireMap({ months, rows }: { months: string[]; rows: RepertoireRow[] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 lg:-mx-6 lg:px-6">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[0.78rem]">
        <caption className="sr-only">Tipos de prática por mês</caption>
        <thead>
          <tr>
            <th scope="col" className="w-44 pb-2 text-left font-semibold text-muted">
              Tipo
            </th>
            {months.map((m) => (
              <th key={m} scope="col" className="pb-2 text-center font-medium text-muted">
                {monthLabel(m)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.form}>
              <th scope="row" className="border-t border-hairline py-2.5 pr-3 text-left align-middle font-normal">
                <span className="block font-semibold text-midnight">{row.form}</span>
                <span className="block text-[0.7rem] text-muted">desde {dateBR(row.first)}</span>
              </th>
              {months.map((m) => {
                const n = row.byMonth[m] ?? 0;
                return (
                  <td key={m} className="border-t border-hairline py-2.5 text-center align-middle">
                    {n > 0 ? (
                      <span
                        title={`${row.form}: ${n} em ${monthLong(m)}`}
                        className={cn(
                          "mx-auto block rounded-full",
                          row.form === HANDWRITTEN ? "bg-orange" : "bg-purple",
                          n === 1 ? "size-2.5 opacity-70" : n === 2 ? "size-3.5 opacity-85" : "size-[18px]",
                        )}
                      >
                        <span className="sr-only">{n}</span>
                      </span>
                    ) : (
                      <span aria-hidden className="mx-auto block size-1 rounded-full bg-hairline" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Momentos marcantes ----------------------------------------------------------------------------- */

export function MilestoneTimeline({
  milestones,
  media,
  limit,
}: {
  milestones: Milestone[];
  media: StudentMedia[];
  limit?: number;
}) {
  const list = limit ? milestones.slice(-limit) : milestones;
  return (
    <ol className="relative space-y-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-hairline">
      {list.map((m) => {
        const photo = m.mediaId ? media.find((x) => x.id === m.mediaId) : undefined;
        return (
          <li key={m.id} className="relative pl-8">
            <span aria-hidden className="absolute left-0 top-1 size-[15px] rounded-full border-[3px] border-card bg-orange shadow-[0_0_0_1px_var(--color-hairline)]" />
            <p className="text-[0.74rem] font-semibold text-purple">{dateBR(m.occurredOn)}</p>
            <h3 className="mt-0.5 font-serif text-[1.08rem] font-semibold leading-snug text-midnight">{m.title}</h3>
            <div className="mt-2 flex gap-4">
              <div className="min-w-0 flex-1">
                {m.body && <p className="text-[0.88rem] leading-relaxed text-ink">{m.body}</p>}
                {m.quote && (
                  <blockquote className="mt-3 border-l-2 border-orange pl-3 text-[0.86rem] italic leading-relaxed text-midnight">
                    “{m.quote}”
                  </blockquote>
                )}
                <Link
                  href={journeyHref("encontros", {}, sessionAnchor(m.occurredOn))}
                  className="mt-2.5 inline-flex items-center gap-1 text-[0.78rem] font-semibold text-purple hover:text-purple-deep"
                >
                  Ver o encontro
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </Link>
              </div>
              {photo?.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.url} alt={photo.caption ?? ""} loading="lazy" className="hidden h-28 w-20 shrink-0 rounded-tile object-cover ring-1 ring-hairline sm:block" />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* Encontros ----------------------------------------------------------------------------------------- */

export function SessionTimeline({
  sessions,
  revisions,
  references,
}: {
  sessions: JourneySession[];
  revisions: Map<string, Production[]>;
  references: StudyReference[];
}) {
  const refById = new Map(references.map((r) => [r.id, r]));
  const byMonth = new Map<string, JourneySession[]>();
  for (const s of [...sessions].reverse()) byMonth.set(s.heldOn.slice(0, 7), [...(byMonth.get(s.heldOn.slice(0, 7)) ?? []), s]);

  return (
    <div className="space-y-10">
      {[...byMonth.entries()].map(([month, list]) => (
        <section key={month} aria-labelledby={`mes-${month}`}>
          <h2 id={`mes-${month}`} className="mb-4 font-serif text-[1.2rem] font-semibold text-midnight first-letter:uppercase">
            {monthLong(month)}
          </h2>
          <ol className="space-y-4">
            {list.map((s) => {
              const originals = s.productions.filter((p) => !p.revisionOf);
              const forms = [...new Set(originals.map(formOf))];
              const sessionRefs = [...new Set([...originals.map((p) => p.referenceId), ...s.media.map((m) => m.referenceId)].filter((x): x is string => !!x))]
                .map((id) => refById.get(id))
                .filter((r): r is StudyReference => !!r);
              return (
                <li key={s.id} id={sessionAnchor(s.heldOn)} className="scroll-mt-24 rounded-box bg-card p-5 shadow-card lg:p-6">
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[0.76rem] font-semibold text-purple">{dateBR(s.heldOn)}</p>
                      <h3 className="mt-0.5 font-serif text-[1.15rem] font-semibold leading-snug text-midnight">{s.title ?? "Encontro"}</h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {forms.map((f) => (
                        <Pill key={f}>{f}</Pill>
                      ))}
                      {s.media.length > 0 && (
                        <Pill tone="orange" icon={Camera}>
                          {s.media.length} {s.media.length === 1 ? "foto" : "fotos"}
                        </Pill>
                      )}
                    </div>
                  </header>
                  {sessionRefs.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sessionRefs.map((r) => (
                        <ReferenceChip key={r.id} reference={r} />
                      ))}
                    </div>
                  )}
                  {s.summary && <p className="mt-3 text-[0.88rem] leading-relaxed text-ink">{s.summary}</p>}
                  {originals.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {originals.map((p) => (
                        <ProductionCard key={p.id} production={p} revisions={revisions.get(p.id)} showDate={false} />
                      ))}
                    </div>
                  )}
                  {s.media.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-[0.74rem] font-semibold text-muted">Do caderno</p>
                      <PhotoGallery photos={s.media} variant="strip" showDate={false} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

/* Leituras, vídeos e filmes ---------------------------------------------------------------------- */

export function ReferenceThreads({ threads }: { threads: ReferenceThread[] }) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {threads.map(({ reference, items, first, last }) => {
        const Icon = referenceIcon[reference.kind];
        const isThread = items.length > 2;
        return (
          <article key={reference.id} className={cn("rounded-box bg-card p-5 shadow-card lg:p-6", isThread && "xl:col-span-2")}>
            <header className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-tile bg-orange/12 text-orange-deep">
                <Icon aria-hidden className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-muted">{referenceKindLabel[reference.kind]}</p>
                <h3 className="font-serif text-[1.15rem] font-semibold leading-snug text-midnight">{reference.title}</h3>
                {reference.creator && <p className="text-[0.82rem] text-muted">{reference.creator}</p>}
                <p className="mt-1 text-[0.78rem] text-muted">
                  {items.length} {items.length === 1 ? "registro" : "registros"}
                  {first && last && first !== last ? ` · de ${dateBR(first)} a ${dateBR(last)}` : first ? ` · ${dateBR(first)}` : ""}
                </p>
              </div>
            </header>
            {reference.note && <p className="mt-3 text-[0.86rem] leading-relaxed text-ink">{reference.note}</p>}

            <ol className={cn("mt-5 gap-3", isThread ? "grid sm:grid-cols-2 lg:grid-cols-3" : "space-y-3")}>
              {items.map((item, i) => (
                <li key={i}>
                  <Link
                    href={journeyHref("encontros", {}, item.date ? sessionAnchor(item.date) : undefined)}
                    className="group flex h-full gap-3 rounded-tile bg-canvas/70 p-3 transition hover:bg-surface"
                  >
                    {item.type === "media" && item.media.url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.media.url} alt="" loading="lazy" className="h-20 w-14 shrink-0 rounded-md object-cover" />
                    )}
                    <span className="min-w-0">
                      <span className="block text-[0.72rem] font-semibold text-purple">
                        {dateBR(item.date)} · {item.type === "media" ? "Caderno" : formOf(item.production)}
                      </span>
                      <span className="mt-1 line-clamp-3 block text-[0.82rem] leading-snug text-ink">
                        {item.type === "media" ? item.media.caption : item.production.content}
                      </span>
                      <span className="mt-2 block">
                        <OpenCue label="Ver encontro" />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </div>
  );
}

/* Temas ------------------------------------------------------------------------------------------- */

export function ThemeCloud({ themes, active }: { themes: Theme[]; active?: string }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {themes.map((t) => (
        <li key={t.tag}>
          <Link
            href={journeyHref("producoes", { tema: active === t.tag ? undefined : t.tag })}
            aria-current={active === t.tag ? "true" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[0.82rem] font-semibold transition",
              active === t.tag ? "border-midnight bg-midnight text-snow" : "border-hairline bg-card text-midnight hover:border-purple/30 hover:bg-surface",
            )}
          >
            {t.tag}
            <span className={cn("rounded-full px-1.5 text-[0.7rem]", active === t.tag ? "bg-snow/15" : "bg-surface text-purple")}>{t.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* Citação ------------------------------------------------------------------------------------------ */

export function VoiceQuote({ quote, date, className }: { quote: string; date: string; className?: string }) {
  return (
    <figure className={className}>
      <Quote aria-hidden className="size-6 text-orange" />
      <blockquote className="mt-2 font-serif text-[1.25rem] font-semibold italic leading-snug">“{quote}”</blockquote>
      <figcaption className="mt-2 text-[0.78rem] opacity-75">Você, em {dateBR(date)}</figcaption>
    </figure>
  );
}
