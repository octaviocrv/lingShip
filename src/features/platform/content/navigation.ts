import {
  BookOpen,
  ClipboardList,
  Globe,
  GraduationCap,
  FolderOpen,
  House,
  LayoutDashboard,
  Library,
  Route,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { routes } from "@/config/routes";

export type NavItem = {
  label: string;
  /** rótulo curto da barra de abas do celular */
  short?: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  exact?: boolean;
  newTab?: boolean;
};

const s = routes.platform.student;
const t = routes.platform.teacher;
const m = routes.platform.management;

/**
 * Aluno, em dois grupos:
 * - Estudar: onde o aluno encontra cursos, exercícios, materiais e seu percurso;
 * - Sua conta: oferta e administração (mentoria, compras, configurações).
 */
export const studentNav: NavItem[] = [
  { label: "Início", href: s.home, icon: House, exact: true },
  { label: "Meus cursos", short: "Cursos", href: s.courses, icon: BookOpen },
  { label: "Exercícios", short: "Práticas", href: s.exercises, icon: ClipboardList },
  { label: "Materiais", short: "Materiais", href: s.materials, icon: FolderOpen },
  { label: "Meu percurso", short: "Percurso", href: s.journey, icon: Route },
];

export const studentNavSecondary: NavItem[] = [
  { label: "Configurações", href: s.settings, icon: Settings },
];

/** Rótulos dos grupos do menu do aluno (a professora não usa rótulos). */
export const studentNavLabels = { nav: "Estudar", secondary: "Sua conta" } as const;

export const teacherNav: NavItem[] = [
  { label: "Visão geral", href: t.home, icon: LayoutDashboard, exact: true },
  { label: "Conteúdos", href: t.contents, icon: Library },
  { label: "Cursos", href: t.courses, icon: BookOpen },
  { label: "Alunos", href: t.students, icon: Users },
  { label: "Mentoria", href: t.mentoring, icon: GraduationCap },
];

export const teacherNavSecondary: NavItem[] = [
  { label: "Métricas", href: m.metrics, icon: LayoutDashboard },
  { label: "Financeiro", href: m.finance, icon: Wallet },
  { label: "Cadastros e acessos", href: m.students, icon: Users },
  { label: "Sistema", href: m.system, icon: ShieldCheck },
  { label: "Ver o site", href: routes.home, icon: Globe, newTab: true },
];

export const teacherNavLabels = { nav: "Plataforma", secondary: "Gestão" } as const;
