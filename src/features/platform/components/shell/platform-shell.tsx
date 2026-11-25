import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MobileNav, Sidebar, type PlatformArea } from "./sidebar";
import { Topbar } from "./topbar";
import type { PanelSwitch } from "./user-menu";

/**
 * Moldura das áreas logadas (aluno e professora): barra lateral à esquerda, barra superior
 * com busca e perfil, e o conteúdo num fundo `canvas` com bastante respiro.
 */
export function PlatformShell({
  area,
  homeHref,
  sidebarFooter,
  searchAction,
  searchPlaceholder,
  showSearch,
  user,
  menuLinks,
  panelSwitch,
  children,
}: {
  area: PlatformArea;
  homeHref: string;
  sidebarFooter?: ReactNode;
  searchAction: string;
  searchPlaceholder: string;
  showSearch?: boolean;
  user: { name: string; role: string; initials?: string; photo?: string };
  /** atalhos extras no menu do perfil (ex.: Administração) */
  menuLinks?: { label: string; href: string }[];
  /** equipe: botão abaixo de "Sair da conta" para o outro painel */
  panelSwitch?: PanelSwitch;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100svh-var(--demo-bar-h,0px))] bg-canvas">
      <Sidebar homeHref={homeHref} area={area} footer={sidebarFooter} />
      {/* aluno: espaço para a barra de abas fixa embaixo no celular */}
      <div className={cn("min-w-0 flex-1 px-4 pb-16 sm:px-6 lg:px-10 2xl:px-14", area === "student" && "max-lg:pb-28")}>
        <div className="mx-auto max-w-[1360px]">
          <Topbar area={area} homeHref={homeHref} searchAction={searchAction} searchPlaceholder={searchPlaceholder} showSearch={showSearch} user={user} menuLinks={menuLinks} panelSwitch={panelSwitch} />
          <MobileNav area={area} />
          <main className="plataforma-conteudo pt-2 lg:pt-4">{children}</main>
        </div>
      </div>
    </div>
  );
}
