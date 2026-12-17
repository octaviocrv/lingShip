"use client";

import { useId, useMemo, useState } from "react";
import { Search, UserRound, Users } from "lucide-react";
import type { ContentAudience } from "@/domain/types";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/format";
import { Avatar } from "../components/ui";
import { field, focus } from "../lessons/modal-ui";

/** Aluno que pode ser escolhido como destinatário. */
export type PickableStudent = { id: string; name: string; status: "active" | "paused" | "ended"; photoUrl?: string | null };
export type AudienceValue = { audience: ContentAudience; ids: string[] };

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * "Para quem": todos os alunos ou alunos escolhidos, com busca e caixas de marcar.
 * Controlado pelo pai. Com `asFormFields`, também escreve campos escondidos (audience e studentIds)
 * para os formulários que enviam por <form action>.
 *
 * A lista é filtrada no navegador (são poucas dezenas de alunos): sem consulta a cada tecla.
 * Alunos encerrados só aparecem se já estavam marcados, para a professora poder tirá-los.
 */
export function AudiencePicker({
  students,
  value,
  onChange,
  loading = false,
  loadError = false,
  onRetry,
  asFormFields = false,
  hideLegend = false,
  error,
}: {
  students: PickableStudent[];
  value: AudienceValue;
  onChange: (next: AudienceValue) => void;
  loading?: boolean;
  loadError?: boolean;
  onRetry?: () => void;
  asFormFields?: boolean;
  hideLegend?: boolean;
  error?: string;
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const selected = useMemo(() => new Set(value.ids), [value.ids]);

  const visible = useMemo(() => {
    const term = fold(query.trim());
    return students
      .filter((s) => s.status !== "ended" || selected.has(s.id))
      .filter((s) => !term || fold(s.name).includes(term));
  }, [students, query, selected]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({ audience: "selected", ids: [...next] });
  };
  const markVisible = () => onChange({ audience: "selected", ids: [...new Set([...selected, ...visible.map((s) => s.id)])] });
  const clear = () => onChange({ audience: "selected", ids: [] });

  const options = [
    { id: "all", label: "Todos os alunos", hint: "Quem entrar depois também recebe", icon: Users },
    { id: "selected", label: "Alunos escolhidos", hint: "Só quem você marcar vê e acessa", icon: UserRound },
  ] as const;
  const chosen = value.audience === "selected" ? value.ids.length : 0;

  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-[0.8rem] font-semibold text-[#241b3a]"}>Para quem</legend>
      {asFormFields && (
        <>
          <input type="hidden" name="audience" value={value.audience} />
          {value.audience === "selected" && value.ids.map((id) => <input key={id} type="hidden" name="studentIds" value={id} />)}
        </>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => {
          const active = value.audience === o.id;
          return (
            <label
              key={o.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-[14px] border-[1.5px] bg-white p-3.5 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#8b6be8]",
                active ? "border-[#5b2bd0] bg-[#ede7ff]" : "border-[#cdbdf5] hover:bg-[#f6f4fa]",
              )}
            >
              <input
                type="radio"
                name={`${uid}-audience`}
                checked={active}
                onChange={() => onChange({ audience: o.id, ids: value.ids })}
                className="mt-1 size-4 accent-[#5b2bd0]"
              />
              <span>
                <span className="flex items-center gap-2 text-[0.9rem] font-bold text-[#241b3a]">
                  <o.icon aria-hidden className="size-4 text-[#5b2bd0]" />
                  {o.label}
                </span>
                <span className="mt-0.5 block text-[0.78rem] leading-snug text-[#5a5370]">{o.hint}</span>
              </span>
            </label>
          );
        })}
      </div>

      {value.audience === "selected" && (
        <div className="mt-3 rounded-[14px] border border-[#e6e1f0] bg-[#faf8ff] p-3">
          {loadError ? (
            <div role="alert" className="px-1 py-3 text-[0.84rem] text-[#9a3412]">
              Não foi possível carregar os alunos. <button type="button" onClick={onRetry} className="font-semibold underline">Tentar novamente</button>
            </div>
          ) : loading ? (
            <p role="status" className="px-1 py-3 text-[0.84rem] text-[#5a5370]">Carregando alunos…</p>
          ) : students.length === 0 ? (
            <p className="px-1 py-3 text-[0.84rem] text-[#5a5370]">Nenhum aluno cadastrado ainda.</p>
          ) : (
            <>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#5a5370]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar aluno"
                  aria-label="Buscar aluno"
                  autoComplete="off"
                  className={cn(field, "pl-10")}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                <p role="status" className="text-[0.78rem] font-semibold text-[#4c1fb0]">
                  {chosen === 0 ? "Nenhum aluno marcado" : chosen === 1 ? "1 aluno marcado" : `${chosen} alunos marcados`}
                </p>
                <div className="flex gap-1">
                  <button type="button" onClick={markVisible} className={cn("h-8 cursor-pointer rounded-full px-3 text-[0.78rem] font-semibold text-[#4c1fb0] hover:bg-[#ede7ff]", focus)}>
                    Marcar {query.trim() ? "os da busca" : "todos"}
                  </button>
                  <button type="button" onClick={clear} disabled={chosen === 0} className={cn("h-8 cursor-pointer rounded-full px-3 text-[0.78rem] font-semibold text-[#5a5370] hover:bg-[#ece8f5] disabled:cursor-not-allowed disabled:opacity-50", focus)}>
                    Limpar
                  </button>
                </div>
              </div>
              {visible.length === 0 ? (
                <p className="px-1 py-3 text-[0.84rem] text-[#5a5370]">Nenhum aluno com esse nome.</p>
              ) : (
                <ul className="mt-1 max-h-64 overflow-y-auto pr-1">
                  {visible.map((s) => (
                    <li key={s.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-[#ede7ff] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[#8b6be8]">
                        <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} className="size-4 accent-[#5b2bd0]" />
                        <Avatar src={s.photoUrl ?? undefined} initials={initialsOf(s.name)} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-[0.88rem] font-medium text-[#241b3a]">{s.name}</span>
                        {s.status !== "active" && <span className="shrink-0 text-[0.72rem] font-semibold text-[#5a5370]">{s.status === "paused" ? "pausado" : "encerrado"}</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{error}</p>}
    </fieldset>
  );
}
