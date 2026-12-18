import { routes } from "@/config/routes";

/** Menu do topo no desktop (rótulos curtos, como no protótipo). */
export const navigation = [
  { label: "Início", href: "#inicio" },
  { label: "Materiais", href: "#materiais" },
  { label: "Método", href: "#metodo" },
  { label: "Práticas", href: "#praticas" },
  { label: "Comunidade", href: "#comunidade" },
  // MVP futuro: reativar a navegação de planos quando a seção comercial voltar.
  // { label: "Planos", href: "#planos" },
  { label: "Sobre", href: "#sobre" },
] as const;

/** Menu aberto no celular (rótulos completos, como no protótipo). */
export const mobileNavigation = [
  { label: "Início", href: "#inicio" },
  { label: "Materiais gratuitos", href: "#materiais" },
  { label: "Método", href: "#metodo" },
  { label: "Práticas", href: "#praticas" },
  { label: "Comunidade", href: "#comunidade" },
  // MVP futuro: reativar a navegação de planos e pacotes.
  // { label: "Planos e pacotes", href: "#planos" },
  { label: "Sobre", href: "#sobre" },
  { label: "Dúvidas", href: "#duvidas" },
  { label: "Contato", href: "#contato" },
] as const;

/** Coluna "Navegue" do rodapé. */
export const footerNavigation = [
  { label: "Materiais gratuitos", href: "#materiais" },
  { label: "Método", href: "#metodo" },
  { label: "Práticas", href: "#praticas" },
  { label: "Comunidade", href: "#comunidade" },
  // MVP futuro: reativar a navegação de planos e pacotes.
  // { label: "Planos e pacotes", href: "#planos" },
  { label: "Sobre a Lingship", href: "#sobre" },
  { label: "Perguntas frequentes", href: "#duvidas" },
] as const;

/** Acesso de quem já é aluno: leva para o login da plataforma. */
export const studentAccess = {
  question: "Já é aluno?",
  label: "Acessar plataforma",
  href: routes.auth.login,
} as const;
