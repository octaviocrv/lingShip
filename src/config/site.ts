/**
 * Dados gerais da Lingship usados na página inteira.
 * Origem: protótipo que a Vanessa montou no SITE123 (referencias/site-prototipo-vanessa).
 * Tudo aqui ainda precisa ser confirmado com ela antes da publicação.
 */
const whatsappNumber = "5519997506262";

export const whatsappHref = (message?: string) =>
  `https://wa.me/${whatsappNumber}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

export const siteConfig = {
  name: "Lingship",
  tagline: "Possibilities through language",
  subtitle: "Inglês na prática",
  owner: "Vanessa Mendes",
  description:
    "Plataforma de aprendizagem de inglês criada por Vanessa Mendes: materiais para estudar no seu ritmo, comunidade para praticar e a professora como guia do processo.",
  locale: "pt_BR",
  email: "contato@lingship.com",
  whatsappNumber,
  whatsappDisplay: "(19) 99750-6262",
  whatsappUrl: whatsappHref(),
  year: 2026,
} as const;
