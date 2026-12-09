"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/format";
import { Avatar as UserPhoto } from "../components/ui";

const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

type Student = { id: string; fullName: string; photo?: string | null };
type Placement = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

function Avatar({ name, photo, tone = "neutral" }: { name?: string; photo?: string | null; tone?: "neutral" | "active" }) {
  // foto de perfil do aluno sempre que existir; sem foto, as iniciais
  if (photo) return <UserPhoto src={photo} alt="" size="sm" className="ring-0" />;
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[0.72rem] font-bold", tone === "active" ? "bg-[#dccffa] text-[#3b1590]" : "bg-[#e9e5f2] text-[#241b3a]")}>
      {name ? initialsOf(name) : "?"}
    </span>
  );
}

/**
 * Seletor de aluno do modal "Agendar aula": no lugar da lista nativa do navegador (que não aceita
 * estilo), uma lista com avatar, item marcado e rolagem. Padrão "select-only combobox": o foco fica
 * no botão e as setas movem o item ativo.
 */
export function StudentPicker({ label, students, value, disabled, onChange }: { label: string; students: Student[]; value?: string; disabled?: boolean; onChange: (id: string) => void }) {
  const labelId = useId();
  const listId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const selected = students.find((s) => s.id === value);
  const optionId = (index: number) => `${listId}-${index}`;

  const openList = () => {
    const el = button.current;
    if (!el || disabled) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 16;
    const above = r.top - 16;
    const flip = below < 200 && above > below;
    setPlacement({ left: r.left, width: r.width, maxHeight: Math.min(300, flip ? above : below), ...(flip ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
    setActive(Math.max(0, students.findIndex((s) => s.id === value)));
    setOpen(true);
  };

  const choose = (index: number) => {
    const student = students[index];
    setOpen(false);
    if (student && student.id !== value) onChange(student.id);
    button.current?.focus();
  };

  // fecha ao clicar fora, rolar a página ou redimensionar
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (button.current?.contains(target) || document.getElementById(listId)?.contains(target)) return;
      close();
    };
    const onScroll = (event: Event) => {
      if (!document.getElementById(listId)?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, listId]);

  // mantém o item ativo à vista
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = students.length - 1;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        if (!open) return openList();
        setActive((i) => Math.min(last, Math.max(0, i + (event.key === "ArrowDown" ? 1 : -1))));
        return;
      }
      case "Home":
      case "End":
        if (!open) return;
        event.preventDefault();
        setActive(event.key === "Home" ? 0 : last);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        return open ? choose(active) : openList();
      case "Escape":
        // fecha só a lista; sem isso o Esc fecharia o modal inteiro
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        // digitar a inicial do nome salta para o primeiro aluno que começa com ela
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const from = open ? active + 1 : 0;
          const letter = event.key.toLocaleLowerCase("pt-BR");
          const index = [...students.keys()].sort((a, b) => ((a < from ? 1 : 0) - (b < from ? 1 : 0)) || a - b).find((i) => students[i].fullName.toLocaleLowerCase("pt-BR").startsWith(letter));
          if (index === undefined) return;
          if (!open) openList();
          setActive(index);
        }
    }
  };

  return (
    <div>
      <span id={labelId} className="block text-[0.86rem] font-semibold">{label}</span>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          "mt-2 flex h-[52px] w-full cursor-pointer items-center gap-3 rounded-[12px] border-[1.5px] bg-white px-3 text-left transition-colors disabled:cursor-wait disabled:opacity-70",
          open ? "border-[#5b2bd0] shadow-[0_0_0_4px_#e4dcfa]" : "border-[#8f84ab] hover:border-[#5b2bd0]",
          focus,
        )}
      >
        <Avatar name={selected?.fullName} photo={selected?.photo} />
        <span className={cn("min-w-0 flex-1 truncate text-[1rem] font-semibold", selected ? "text-[#241b3a]" : "text-[#5a5370]")}>{selected?.fullName ?? "Escolha um aluno"}</span>
        <ChevronDown aria-hidden className={cn("size-5 shrink-0 text-[#3d3555] transition-transform", open && "rotate-180")} />
      </button>

      {open && placement && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          style={{ left: placement.left, width: placement.width, maxHeight: placement.maxHeight, top: placement.top, bottom: placement.bottom }}
          className="fixed z-50 overflow-y-auto overscroll-contain rounded-[14px] border border-[#e6e1f0] bg-white p-1.5 shadow-[0_16px_40px_rgba(36,27,58,0.18)]"
        >
          {students.map((student, index) => {
            const isSelected = student.id === value;
            return (
              <li
                key={student.id}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                onMouseMove={() => active !== index && setActive(index)}
                // mousedown não tira o foco do botão; a escolha acontece no clique
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-[0.9rem] transition-colors",
                  isSelected ? "bg-[#ede7ff] font-bold text-[#4c1fb0]" : "font-medium text-[#241b3a]",
                  active === index && !isSelected && "bg-[#f6f4fa]",
                )}
              >
                <Avatar name={student.fullName} photo={student.photo} tone={isSelected ? "active" : "neutral"} />
                <span className="min-w-0 flex-1 truncate">{student.fullName}</span>
                {isSelected && <Check aria-hidden className="size-[18px] shrink-0 text-[#5b2bd0]" strokeWidth={2.4} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
