import {
  BookOpen,
  ClipboardList,
  CircleUserRound,
  ShieldCheck,
  Dumbbell,
  Globe,
  // GraduationCap, // Reativar junto da Mentoria.
  FolderOpen,
  House,
  Layers,
  LayoutDashboard,
  Library,
  MessagesSquare,
  Route,
  Settings,
  Users,
  Video,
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
  nested?: boolean;
  newTab?: boolean;
};

const s = routes.platform.student;
const t = routes.platform.teacher;
const ad = routes.platform.admin;

/**
 * Aluno, em dois grupos:
 * - Estudar: onde o aluno aprende (continuar, cursos, conversas, o próprio percurso);
 * - Sua conta: oferta e administração (mentoria, compras, configurações).
 */
export const studentNav: NavItem[] = [
  { label: "Início", href: s.home, icon: House, exact: true },
  { label: "Minhas aulas", short: "Aulas", href: s.classes, icon: Video },
  { label: "Minhas tarefas", short: "Tarefas", href: s.tasks, icon: ClipboardList },
  { label: "Praticar", short: "Praticar", href: s.practice, icon: Dumbbell },
  { label: "Materiais", short: "Materiais", href: s.materials, icon: FolderOpen },
  { label: "Revisão", short: "Revisão", href: s.review, icon: Layers },
  // MVP futuro: reativar a aba Explorar junto da curadoria de conteúdos externos.
  // { label: "Explorar", short: "Explorar", href: s.explore, icon: Compass },
  { label: "Meus cursos", short: "Cursos", href: s.courses, icon: BookOpen },
  { label: "Conversas", href: s.conversations, icon: MessagesSquare },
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
  // Futuro: reativar quando a Mentoria entrar no escopo.
  // { label: "Mentoria", href: t.mentoring, icon: GraduationCap },
];

export const teacherNavSecondary: NavItem[] = [
  { label: "Ver o site", href: routes.home, icon: Globe, newTab: true },
  { label: "Ver como aluno", href: s.home, icon: CircleUserRound, newTab: true },
  { label: "Configurações", href: t.settings, icon: Settings },
];

/** Administração técnica e métricas (papel admin). */
export const adminNav: NavItem[] = [
  { label: "Métricas", href: ad.metrics, icon: LayoutDashboard, exact: true },
  { label: "Financeiro", href: ad.finance, icon: Wallet, nested: true },
  { label: "Cadastros e acessos", href: ad.students, icon: Users },
  { label: "Sistema", href: ad.system, icon: ShieldCheck },
];

export const adminNavSecondary: NavItem[] = [];
