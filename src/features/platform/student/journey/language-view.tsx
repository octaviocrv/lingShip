"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { dateBR, monthLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import { cumulativeVocabulary, inRange, keptWords, markUses, monthOf, monthsIn, notBack, revisited, transferred, type PathData, type Period } from "./analytics";
import { markGroupHint, markGroupLabel, type MarkGroup } from "./language";
import { EvidenceList } from "./panorama";
import { journeyHref } from "./period";
import { OpenCue } from "../../components/ui";
import { Figure, HowCounted, Panel, PanelHead, plural } from "./shared";
import { AnimatedNumber, kindColor, Meter, Reveal, TrendLine } from "./viz";

export function LanguageView({ data, period }: { data: PathData; period: Period }) {
  const r = period.range;
  const scoped = useMemo(() => data.productions.filter((p) => inRange(p.date, r)), [data.productions, r]);
  const marks = useMemo(() => markUses(scoped, data.productions), [scoped, data.productions]);
  const [open, setOpen] = useState<string | null>(null);
  // no máximo 12 colunas de mês (as mais recentes), para a tabela caber sem virar um mosaico ilegível
  const months = monthsIn(r.from, r.to).slice(-12);
  const groups: MarkGroup[] = ["organizacao", "frases", "interacao"];
  const sel = marks.find((m) => m.id === open);
  const byMonth = (id: string, m: string) => new Set(marks.find((x) => x.id === id)?.evidence.filter((e) => monthOf(e.date) === m).map((e) => e.productionId)).size;

  const vocab = cumulativeVocabulary(data.productions, r);
  const vocabStart = vocab[0] ? vocab[0].total - vocab[0].added : 0;
  const vocabEnd = vocab.at(-1)?.total ?? 0;

  // temas que voltaram em meses diferentes
  const themes = new Map<string, Set<string>>();
  for (const p of scoped) for (const t of p.tags) themes.set(t, (themes.get(t) ?? new Set()).add(monthOf(p.date!)));
  const themeRows = [...themes.entries()].map(([t, ms]) => ({ t, months: [...ms].sort(), n: scoped.filter((p) => p.tags.includes(t)).length })).sort((a, b) => b.months.length - a.months.length || b.n - a.n);

  // leituras que atravessaram encontros
  const refRows = data.references
    .map((ref) => {
      const dates = [...new Set(scoped.filter((p) => p.referenceId === ref.id).map((p) => p.date!))].sort();
      return { ref, dates };
    })
    .filter((x) => x.dates.length > 0)
    .sort((a, b) => b.dates.length - a.dates.length);

  const revised = scoped.filter((p) => p.revisions.length).sort((a, b) => b.date!.localeCompare(a.date!));

  return (
    <div className="space-y-5">
      <Reveal>
        <Panel>
          <PanelHead question="Jeitos de dizer que você já usou" title="O que aparece nas suas práticas, mês a mês" />
          {marks.length === 0 ? (
            <p className="text-[0.84rem] text-muted">Nenhuma prática neste período.</p>
          ) : (
            <div className="-mx-5 overflow-x-auto px-5 lg:-mx-6 lg:px-6">
              <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[0.78rem]">
                <caption className="sr-only">Jeitos de dizer por mês (número de práticas em que aparecem)</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-56 pb-2 text-left font-semibold text-muted">
                      Jeito de dizer
                    </th>
                    {months.map((m) => (
                      <th key={m} scope="col" className="pb-2 text-center font-medium text-muted">
                        {monthLabel(m)}
                      </th>
                    ))}
                    <th scope="col" className="w-24 pb-2 text-right font-semibold text-muted">
                      Expressões
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => {
                    const list = marks.filter((m) => m.group === g);
                    if (!list.length) return null;
                    return (
                      <Fragment key={g}>
                        <tr>
                          <th colSpan={months.length + 2} scope="colgroup" className="pb-1.5 pt-4 text-left">
                            <span className="text-[0.74rem] font-bold uppercase tracking-[0.12em] text-purple">{markGroupLabel[g]}</span>
                            <span className="ml-2 font-normal text-muted">{markGroupHint[g]}</span>
                          </th>
                        </tr>
                        {list.map((m) => {
                          const active = open === m.id;
                          return (
                            <tr key={m.id} className={cn("group transition-colors", active ? "bg-surface" : "hover:bg-canvas")}>
                              <th scope="row" className="rounded-l-tile border-t border-hairline py-2 pl-2 pr-3 text-left align-middle font-normal">
                                <button type="button" aria-expanded={active} onClick={() => setOpen(active ? null : m.id)} className="w-full text-left">
                                  <span className="block font-semibold text-midnight group-hover:text-purple">{m.label}</span>
                                  <span className="block truncate text-[0.7rem] text-muted">
                                    {plural(m.productions, "prática", "práticas")}
                                    {revisited(m) ? " · voltou em outros meses" : ""}
                                    {notBack(m, data.today) ? " · apareceu e não voltou" : ""}
                                  </span>
                                  <span className="mt-0.5 block text-[0.7rem] font-semibold text-purple">{active ? "Esconder frases" : "Ver minhas frases"}</span>
                                </button>
                              </th>
                              {months.map((mo) => {
                                const n = byMonth(m.id, mo);
                                return (
                                  <td key={mo} className="border-t border-hairline py-2 text-center align-middle" title={n ? `${m.label}: ${n} em ${monthLabel(mo)}` : undefined}>
                                    {n > 0 ? (
                                      <span
                                        className={cn("jx-pop mx-auto block rounded-full bg-purple", n === 1 ? "size-2.5 opacity-60" : n === 2 ? "size-3.5 opacity-80" : "size-[18px]")}
                                      >
                                        <span className="sr-only">{n}</span>
                                      </span>
                                    ) : (
                                      <span aria-hidden className="mx-auto block size-1 rounded-full bg-hairline" />
                                    )}
                                  </td>
                                );
                              })}
                              <td className="rounded-r-tile border-t border-hairline py-2 pr-2 text-right align-middle tabular-nums text-muted">
                                {m.forms.length}
                                {transferred(m) && <span className="sr-only"> expressões diferentes</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div aria-live="polite">{sel && <EvidenceList key={sel.id} mark={sel} limit={10} />}</div>
          <HowCounted>
            <p>Cada ponto é um mês em que você usou esse jeito de dizer; quanto maior, em mais práticas daquele mês. Toque num item para ler as suas frases.</p>
            <p>Procuramos pelas palavras de cada frase (a lista aparece em cada item, como <em>because, so, therefore</em>). Não é avaliação: serve para você ver o que já usa e o que pode voltar a usar.</p>
          </HowCounted>
        </Panel>
      </Reveal>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Reveal>
          <Panel className="h-full">
            <PanelHead question="Seu vocabulário" title="Palavras diferentes que você já usou" />
            <dl className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Figure label="Até agora" value={<AnimatedNumber value={vocabEnd} />} />
              <Figure label="Novas neste período" value={<AnimatedNumber value={vocabEnd - vocabStart} />} />
              <Figure label="Práticas neste período" value={<AnimatedNumber value={scoped.length} />} />
            </dl>
            <TrendLine
              points={vocab.map((v) => ({ key: v.month, label: monthLabel(v.month), value: v.total, note: v.added ? `+${v.added} novas` : "nenhuma nova" }))}
              format={(v) => Math.round(v).toLocaleString("pt-BR")}
              label="Palavras diferentes que você já usou"
              area
              height={180}
            />
            <HowCounted>
              <p>Somamos, em ordem de data, cada palavra que aparece pela primeira vez nas suas práticas. Cada forma conta separada (go, goes, went) e palavras em português que entraram no texto também contam, porque ficam no registro do jeito que saíram.</p>
            </HowCounted>
          </Panel>
        </Reveal>

        <Reveal delay={80}>
          <Panel className="h-full">
            <PanelHead question="O que você retoma" title="Assuntos que voltaram" />
            {themeRows.length ? (
              <ul className="space-y-2.5">
                {themeRows.slice(0, 8).map((t) => (
                  <li key={t.t}>
                    <Link href={journeyHref("producoes", { tema: t.t })} className="group flex items-center gap-3 rounded-md">
                      <span className="w-40 min-w-0 shrink-0 truncate text-[0.82rem] font-semibold text-midnight group-hover:text-purple">{t.t}</span>
                      <span className="relative h-4 flex-1" aria-label={`${t.months.length} meses, ${t.n} práticas`}>
                        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-hairline" />
                        {monthsIn(r.from, r.to).map((mo, i, all) =>
                          t.months.includes(mo) ? (
                            <span
                              key={mo}
                              title={monthLabel(mo)}
                              className="jx-pop absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple"
                              style={{ left: `${all.length === 1 ? 50 : (i / (all.length - 1)) * 100}%` }}
                            />
                          ) : null,
                        )}
                      </span>
                      <span className="w-16 shrink-0 text-right text-[0.72rem] tabular-nums text-muted">{plural(t.months.length, "mês", "meses")}</span>
                      <OpenCue label="Ver" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.84rem] text-muted">Nenhum assunto registrado neste período.</p>
            )}
            {refRows.length > 0 && (
              <div className="mt-5 border-t border-hairline pt-4">
                <p className="mb-2.5 text-[0.74rem] font-semibold text-muted">Leituras e vídeos que você retomou</p>
                <ul className="space-y-1.5">
                  {refRows.slice(0, 5).map(({ ref, dates }) => (
                    <li key={ref.id} className="flex items-baseline justify-between gap-3 text-[0.82rem]">
                      <span className="truncate font-semibold text-midnight">{ref.title}</span>
                      <span className="shrink-0 text-[0.72rem] text-muted">
                        {plural(dates.length, "dia", "dias")} · {dateBR(dates[0])}
                        {dates.length > 1 ? ` a ${dateBR(dates.at(-1))}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <HowCounted>
              <p>Um assunto “volta” quando aparece em práticas de meses diferentes. Cada ponto é um mês com aquele assunto.</p>
            </HowCounted>
          </Panel>
        </Reveal>
      </div>

      <Reveal>
        <Panel id="revisoes">
          <PanelHead question="Onde você pode melhorar" title="Sua versão e a versão revisada" />
          {revised.length ? (
            <ul className="divide-y divide-hairline">
              {revised.map((p) => {
                const k = keptWords(p.content, p.revisions[0].content);
                return (
                  <li key={p.id} className="grid gap-3 py-3.5 first:pt-0 last:pb-0 sm:grid-cols-[1fr_16rem] sm:items-center">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[0.72rem] font-semibold text-muted">
                        <span aria-hidden className="size-2 rounded-full" style={{ background: kindColor[p.kind] }} />
                        {dateBR(p.date)} · {p.form} · {p.revisions[0].note ?? "Versão revisada"}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[0.86rem] leading-relaxed text-ink">{p.content}</p>
                    </div>
                    <div>
                      {k && (
                        <>
                          <p className="mb-1.5 text-[0.76rem] text-ink">
                            <strong className="font-semibold text-midnight">{k.kept}</strong> de {k.total} palavras suas ficaram iguais
                          </p>
                          <Meter value={k.kept} max={k.total} label={`${k.kept} de ${k.total} palavras ficaram iguais`} />
                        </>
                      )}
                      <Link href={p.sessionId ? journeyHref("encontros", {}, `encontro-${p.date}`) : journeyHref("producoes", { tipo: p.form })} className="mt-2 inline-flex items-center gap-1 text-[0.76rem] font-semibold text-purple hover:text-purple-deep">
                        Ver as duas versões <ArrowUpRight aria-hidden className="size-3.5" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[0.84rem] text-muted">Nenhuma versão revisada neste período.</p>
          )}
          <HowCounted>
            <p>Contamos as palavras do seu texto que continuam, na mesma ordem, na versão revisada. É o que já estava no caminho; o que mudou aparece destacado dentro de cada prática.</p>
          </HowCounted>
        </Panel>
      </Reveal>
    </div>
  );
}
