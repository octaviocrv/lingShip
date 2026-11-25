"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, ChevronDown, LogOut, ShieldCheck } from "lucide-react";
import { signOutAction } from "@/features/auth/actions";
import { cn } from "@/lib/cn";
import type { PlatformArea } from "./sidebar";
import { Avatar } from "../ui";

/** Atalho para o outro painel da equipe (professora <-> métricas), sem sair da conta. */
export type PanelSwitch = { label: string; href: string };

/** Perfil na barra superior, com menu para sair da conta e, para a equipe, trocar de painel. */
export function UserMenu({
  area,
  user,
  links = [],
  panelSwitch,
}: {
  area: PlatformArea;
  user: { name: string; role: string; initials?: string; photo?: string };
  links?: { label: string; href: string }[];
  panelSwitch?: PanelSwitch;
}) {
  const panel = { student: "Área do aluno", teacher: "Painel da professora", admin: "Administração" }[area];
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Menu de ${user.name}, ${user.role}. Painel atual: ${panel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex cursor-pointer items-center gap-3 rounded-full py-1 pl-1 pr-2 transition hover:bg-card sm:pr-3"
      >
        <Avatar src={user.photo} initials={user.initials} alt={user.photo ? user.name : undefined} />
        <span className="hidden text-left sm:block">
          <span className="block text-[0.88rem] font-semibold leading-tight text-midnight">{user.name}</span>
          <span className="block text-[0.74rem] leading-tight text-muted">{user.role}</span>
        </span>
        <ChevronDown aria-hidden className={cn("hidden size-4 text-muted transition-transform sm:block", open && "rotate-180")} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-56 rounded-tile bg-card p-1.5 shadow-card ring-1 ring-hairline">
          <div className="border-b border-hairline px-3 py-2">
            <p className="truncate text-sm font-semibold text-midnight sm:hidden">{user.name}</p>
            <p className="text-xs text-muted sm:hidden">{user.role}</p>
            <p className="text-xs text-muted">Painel atual</p>
            <p className="text-sm font-semibold text-midnight">{panel}</p>
          </div>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[0.86rem] font-semibold text-midnight transition hover:bg-canvas"
            >
              <ShieldCheck aria-hidden className="size-4 text-purple" />
              {link.label}
            </Link>
          ))}
          {panelSwitch && (
            <>
              <div aria-hidden className="my-1 h-px bg-hairline" />
              <Link
                href={panelSwitch.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[0.86rem] font-semibold text-purple transition hover:bg-canvas"
              >
                <ArrowLeftRight aria-hidden className="size-4" />
                {panelSwitch.label}
              </Link>
            </>
          )}
          <form action={signOutAction}>
            <button
              type="submit"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[0.86rem] font-semibold text-midnight transition hover:bg-canvas"
            >
              <LogOut aria-hidden className="size-4 text-purple" />
              Sair da conta
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
