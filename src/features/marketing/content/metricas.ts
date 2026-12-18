/**
 * Faixa de benefícios logo abaixo do hero (antes "Nossos números").
 * Sem estatísticas inventadas: só o que a plataforma realmente oferece. Se a Vanessa passar números
 * reais e verificáveis, dá para voltar a usar o MetricItem (odômetro).
 */
export const metricasSection = {
  eyebrow: "O que você encontra",
  title: "Uma comunidade que cresce falando.",
  // Uma imagem por pessoa (mesmo tamanho): geradas do recorte pessoas-se-divertindo-semfundo.
  people: [
    { src: "/images/site/pessoa-1.webp" },
    { src: "/images/site/pessoa-2.webp" },
    { src: "/images/site/pessoa-3.webp" },
  ] as [{ src: string }, { src: string }, { src: string }],
  photo: {
    alt: "Grupo de estudantes da comunidade Lingship sorrindo e se divertindo juntos",
  },
  description:
    "Estudantes que praticam, se encontram e ganham segurança para se comunicar em inglês. Aqui, cada passo da jornada tem o meu apoio, material e gente do seu lado.",
};

export const metricas: { title: string; label: string }[] = [
  { title: "Aulas", label: "Pensadas para o seu objetivo" },
  { title: "Materiais", label: "Para estudar no seu ritmo" },
  { title: "Comunidade", label: "Para praticar com a gente" },
  { title: "Percurso", label: "Eu acompanho de perto" },
];
