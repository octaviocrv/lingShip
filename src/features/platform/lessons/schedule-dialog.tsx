"use client";

import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, Check, ChevronDown, CircleAlert, Link2, TriangleAlert, X } from "lucide-react";
import { Spinner } from "@/components/feedback";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { meetLinkError, normalizeMeet } from "@/lib/lessons";
import type { LessonConfig } from "@/server/repositories/lessons";
import { AlertDialog } from "@/components/feedback/alert-dialog";
import { useToast } from "@/components/feedback/toast";
import { messages } from "@/config/messages";
import { useAction } from "../courses/use-action";
import { saveLessonLinkAction } from "./actions";
import { firstName } from "./agenda-summary";
import { StudentPicker } from "./student-picker";
import { ModalSlots } from "./modal-slots";
import { closeAction, ConflictProvider } from "./modal-ui";
import { ModalUpcoming } from "./modal-upcoming";

/*
 * Modal "Agendar aula" (visual de 09/12/2026). Tem casca própria (<dialog> nativo) para não
 * alterar o `Modal` compartilhado, que os outros modais da plataforma continuam usando.
 * As cores seguem os tokens do layout aprovado e ficam só aqui.
 */

type Props = {
  students: { id: string; fullName: string; photo?: string | null }[];
  selectedId?: string;
  config: LessonConfig | null;
  initialSection: "dates" | "link";
};

type Tab = "dates" | "slots" | "link";
const tabs: { key: Tab; label: string }[] = [
  { key: "dates", label: "Aula avulsa" },
  { key: "slots", label: "Horários fixos" },
  { key: "link", label: "Link da aula" },
];

const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";
const fieldBorder = "border-[1.5px] border-[#8f84ab]";

export function ScheduleDialog({ students, selectedId, config, initialSection }: Props) {
  const router = useRouter();
  const [switching, startSwitch] = useTransition();
  const { run, pending } = useAction();
  const { toast } = useToast();
  // mensagem do conflito de horário (abre o diálogo de alerta)
  const [conflict, setConflict] = useState<string | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const tabsId = useId();

  const [tab, setTab] = useState<Tab>(initialSection);
  const selected = students.find((s) => s.id === selectedId);
  const savedUrl = config?.meetUrl ?? null;

  // o texto digitado recomeça (com o link salvo) quando o aluno muda
  const [url, setUrl] = useState(savedUrl ?? "");
  const [prevId, setPrevId] = useState(selectedId);
  const [helpOverride, setHelpOverride] = useState<boolean | null>(null);
  if (prevId !== selectedId) {
    setPrevId(selectedId);
    setUrl(savedUrl ?? "");
    setHelpOverride(null);
  }

  const normalized = normalizeMeet(url);
  const valid = typeof normalized === "string" && normalized !== "invalid";
  const invalid = normalized === "invalid";
  // há algo diferente do que está salvo? (link válido: compara já normalizado)
  const dirty = valid ? normalized !== savedUrl : url.trim() !== (savedUrl ?? "");
  const helpOpen = helpOverride ?? !valid;
  const name = selected ? firstName(selected.fullName) : null;

  const close = () => router.replace(routes.platform.teacher.home, { scroll: false });
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  // abre como diálogo modal (foco preso, resto da página inerte); ao fechar devolve o foco a quem abriu
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    linkInput.current?.focus({ preventScroll: true });
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      trigger?.focus?.({ preventScroll: true });
    };
  }, []);

  // ao abrir a aba do link, o foco vai para o campo
  const selectTab = (next: Tab) => {
    setTab(next);
    if (next === "link") window.setTimeout(() => linkInput.current?.focus({ preventScroll: true }), 0);
  };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
    if (!move && edge === null) return;
    event.preventDefault();
    const target = edge ?? (index + move + tabs.length) % tabs.length;
    selectTab(tabs[target].key);
    document.getElementById(`${tabsId}-${tabs[target].key}`)?.focus();
  };

  const changeStudent = (id: string) => {
    if (dirty && !window.confirm("Você digitou um link que ainda não foi salvo. Trocar de aluno descarta esse texto. Continuar?")) return;
    startSwitch(() => router.replace(routes.platform.teacher.schedule(id, tab === "link" ? "link" : undefined), { scroll: false }));
  };

  const hasSaved = Boolean(savedUrl);
  const canSave = Boolean(selectedId && config) && valid && dirty && !pending;

  // salvar o link: sucesso some sozinho; erro fica no toast até fechar, com "Tentar novamente"
  const saveLink = () => {
    if (!selected) return;
    run(
      () => saveLessonLinkAction(selected.id, url),
      () => toast({ tone: "success", title: messages.lesson.linkSaved }),
      (result) => {
        toast({ tone: "error", title: messages.lesson.saveLinkFailedTitle, description: result.message || messages.error.saveFailed, action: { label: "Tentar novamente", onClick: saveLink } });
        return true;
      },
    );
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeRef.current();
      }}
      className="fixed inset-0 m-auto w-[640px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] border-0 bg-[#f6f4fa] p-0 font-sans text-[#241b3a] shadow-[0_24px_60px_rgba(20,12,40,0.45)] backdrop:bg-[#140c28]/60 backdrop:backdrop-blur-sm"
    >
      <ConflictProvider value={setConflict}>
      <div className="flex max-h-[92dvh] flex-col">
        {/* cabeçalho */}
        <header className="flex shrink-0 items-center gap-4 bg-[#241b3a] p-6">
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-white/[0.14] text-white">
            <CalendarDays className="size-6" strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[1.625rem] font-bold leading-tight text-white">Agendar aula</h2>
            <p className="mt-0.5 truncate text-[0.86rem] text-[#d9d2ee]">
              {name ? `${name} · ${tabs.find((t) => t.key === tab)?.label}` : "Escolha um aluno"}
            </p>
          </div>
          <button type="button" aria-label="Fechar" onClick={close} className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-white/45 text-white transition-colors hover:bg-white/10", focus)}>
            <X aria-hidden className="size-5" />
          </button>
        </header>

        {/* abas */}
        <div role="tablist" aria-label="Configuração da agenda" className="flex shrink-0 gap-6 overflow-x-auto border-b border-[#e6e1f0] bg-white px-6">
          {tabs.map(({ key, label }, index) => {
            const active = tab === key;
            return (
              <button
                key={key}
                id={`${tabsId}-${key}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`${tabsId}-panel`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectTab(key)}
                onKeyDown={(event) => onTabKey(event, index)}
                className={cn(
                  "relative inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-[3px] text-[0.9rem] transition-colors",
                  active ? "border-[#5b2bd0] font-bold text-[#241b3a]" : "border-transparent font-semibold text-[#5a5370] hover:text-[#241b3a]",
                  focus,
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* corpo */}
        <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`} className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-6">
          {students.length ? (
            <StudentPicker label="Aluno" students={students} value={selectedId} disabled={switching} onChange={changeStudent} />
          ) : (
            <div className="space-y-3">
              <p>Cadastre um aluno ativo para marcar a primeira aula.</p>
              <Link href={routes.platform.teacher.students} className={cn("inline-flex h-11 items-center rounded-full bg-[#5b2bd0] px-5 text-[0.86rem] font-semibold text-white", focus)}>Abrir alunos</Link>
            </div>
          )}

          {switching ? (
            <p role="status" className="text-[0.86rem] text-[#5a5370]">Carregando horários…</p>
          ) : !selected || !config ? (
            students.length > 0 && <p className="text-[0.86rem] text-[#5a5370]">Escolha um aluno para ver e editar as aulas dele.</p>
          ) : tab === "dates" ? (
            <ModalUpcoming key={selected.id} studentId={selected.id} config={config} startAdding={!config.upcoming.length} />
          ) : tab === "slots" ? (
            <ModalSlots key={selected.id} studentId={selected.id} studentName={name ?? ""} slots={config.slots} startAdding={!config.slots.length} />
          ) : (
            <>
              <div>
                <label htmlFor="meet-url" className="block text-[0.86rem] font-semibold">Link do Google Meet</label>
                <div className="mt-2 flex items-stretch gap-3">
                  <span
                    className={cn(
                      "flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-[12px] bg-white px-4 transition-shadow",
                      invalid ? "border-[1.5px] border-coral-deep" : fieldBorder,
                      !invalid && "focus-within:border-2 focus-within:border-[#5b2bd0] focus-within:shadow-[0_0_0_4px_#e4dcfa]",
                    )}
                  >
                    <Link2 aria-hidden className="size-5 shrink-0 text-[#3d3555]" />
                    <input
                      ref={linkInput}
                      id="meet-url"
                      value={url}
                      onChange={(event) => {
                        setUrl(event.target.value);
                      }}
                      placeholder="meet.google.com/abc-defg-hij"
                      inputMode="url"
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={invalid || undefined}
                      aria-describedby="meet-url-help"
                      className="h-full min-w-0 flex-1 bg-transparent text-[1rem] text-[#241b3a] outline-none placeholder:text-[#5a5370]/80"
                    />
                  </span>
                  {valid && (
                    <a
                      href={normalized}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn("inline-flex h-[52px] shrink-0 items-center gap-2 rounded-[12px] border-2 border-[#5b2bd0] bg-white px-5 text-[0.86rem] font-bold text-[#4c1fb0] transition-colors hover:bg-[#ede7ff]", focus)}
                    >
                      Testar
                      <ArrowUpRight aria-hidden className="size-4" />
                      <span className="sr-only"> (abre em outra aba)</span>
                    </a>
                  )}
                </div>
                <p id="meet-url-help" aria-live="polite" className="mt-2 text-[0.8rem]">
                  {invalid ? (
                    <span className="inline-flex items-start gap-1.5 font-semibold text-coral-deep">
                      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                      {meetLinkError}
                    </span>
                  ) : valid ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532d]">
                      <Check aria-hidden className="size-4 shrink-0" />
                      Formato do link reconhecido. Use “Testar” para conferir a reunião.
                    </span>
                  ) : (
                    <span className="text-[#5a5370]">Cole o link da reunião criada no Google Meet.</span>
                  )}
                </p>
              </div>

              <section aria-label="Como pegar o link" className="rounded-[14px] bg-[#ece8f5] px-5 py-4">
                <button
                  type="button"
                  aria-expanded={helpOpen}
                  aria-controls="meet-help-steps"
                  onClick={() => setHelpOverride(!helpOpen)}
                  className={cn("flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left text-[0.86rem] font-bold", focus)}
                >
                  Como pegar o link
                  <ChevronDown aria-hidden className={cn("size-5 transition-transform", helpOpen && "rotate-180")} />
                </button>
                {helpOpen && (
                  <ol id="meet-help-steps" className="mt-1 space-y-3 text-[0.86rem] text-[#3d3555]">
                    {["Crie a reunião no Google Meet.", "Copie o link da reunião.", "Cole acima e salve. Para trocar depois, é só substituir."].map((step, i) => (
                      <li key={step} className="flex items-center gap-3">
                        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-[#241b3a] text-[0.74rem] font-bold text-white">{i + 1}</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>

        {/* rodapé: só na aba do link (as outras abas salvam dentro dos próprios cartões) */}
        {tab === "link" && selected && config && !switching && (
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-[#e6e1f0] bg-white px-6 py-4">
            <p aria-live="polite" className="flex items-center gap-2 text-[0.86rem] font-semibold">
              {invalid ? (
                <span className="inline-flex items-center gap-2 text-[#8a2f0a]"><TriangleAlert aria-hidden className="size-[18px]" />Corrija o link para salvar</span>
              ) : valid && dirty ? (
                <span className="inline-flex items-center gap-2 text-[#14532d]"><Check aria-hidden className="size-[18px]" />Pronto para salvar</span>
              ) : valid ? (
                <span className="inline-flex items-center gap-2 text-[#14532d]"><Check aria-hidden className="size-[18px]" />Link salvo</span>
              ) : hasSaved ? (
                <span className="font-medium text-[#5a5370]">Cole um novo link para trocar o atual</span>
              ) : (
                <span className="inline-flex items-center gap-2.5 rounded-full border border-[#f1c7a6] bg-[#fff6ef] py-1.5 pl-2.5 pr-4 text-[#8a2f0a]">
                  {/* anel pulsante chama o olho para a pendência (some com "reduzir movimento") */}
                  <span className="relative grid size-[18px] place-items-center">
                    <span aria-hidden className="absolute inline-flex size-full rounded-full bg-[#c2410c]/40 motion-safe:animate-ping" />
                    <TriangleAlert aria-hidden className="relative size-[18px]" />
                  </span>
                  {name} ainda não tem link
                </span>
              )}
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <button type="button" onClick={close} className={cn("inline-flex h-11 cursor-pointer items-center rounded-full border-[1.5px] border-[#8f84ab] bg-white px-6 text-[0.86rem] font-semibold text-[#241b3a] transition-colors hover:bg-[#f6f4fa]", focus)}>
                Cancelar
              </button>
              <a href="https://meet.google.com/home" target="_blank" rel="noopener noreferrer" className={cn("inline-flex h-11 items-center rounded-full px-5 text-[0.86rem] font-semibold text-[#4c1fb0] hover:bg-[#ede7ff]", focus)}>
                Criar link
              </a>
              <button
                type="button"
                disabled={!canSave}
                aria-busy={pending || undefined}
                onClick={saveLink}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-full px-6 text-[0.86rem] font-semibold transition-colors",
                  canSave ? "cursor-pointer bg-[#5b2bd0] text-white shadow-[0_6px_16px_rgba(91,43,208,0.3)] hover:bg-[#4c1fb0]" : "cursor-not-allowed bg-[#e9e5f2] text-[#5a5370]",
                  focus,
                )}
              >
                {pending && <Spinner />}
                {pending ? "Salvando" : "Salvar link"}
              </button>
            </div>
          </footer>
        )}
        {tab !== "link" && selected && config && !switching && (
          <footer className="flex shrink-0 justify-end border-t border-[#e6e1f0] bg-white px-6 py-4">
            <button type="button" onClick={close} className={closeAction}>Fechar</button>
          </footer>
        )}
      </div>
      </ConflictProvider>
      {conflict && <AlertDialog title={messages.lesson.conflictTitle} description={conflict} primary={{ label: messages.lesson.conflictAction }} onClose={() => setConflict(null)} />}
    </dialog>
  );
}
