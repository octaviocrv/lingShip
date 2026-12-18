import type { SituationId } from "./catalog";

/** Estado inicial de uma conta sem histórico. */
export const student = {
  name: "Aluno", firstName: "", initials: "", email: "", phone: "", plan: "Aluno", since: "",
  courses: [] as string[], purchased: [] as string[],
  courseProgress: {} as Record<string, { completed: number[]; next: number; reflections: number; productions: number; lastSeen: string }>,
  saved: [] as string[], watched: [] as string[],
};

export const situationPrompts: { text: string; situation: SituationId; conversation: string }[] = [];
export const upcomingMeetings: { when: string; time: string; title: string; theme: string; kind: "Ao vivo" }[] = [];
export const productions: { id: string; kind: "Áudio" | "Texto"; title: string; detail: string; conversation?: string; date: string; note: string }[] = [];
export const journeyTimeline: { date: string; text: string; target: string }[] = [];
export const purchases: { id: string; date: string; item: string; kind: string; value: number; method: string }[] = [];

/** Mentoria (seção VIII): como funciona, do ponto de vista de quem se candidata. */
export const mentoringSteps = [
  { title: "Candidatura", text: "Você conta seu objetivo, sua situação e envia uma produção inicial." },
  { title: "Conversa inicial", text: "A Vanessa lê sua candidatura e vocês definem o foco do ciclo." },
  { title: "Ciclo de encontros", text: "Encontros, experimentos e produções, com registro do que muda." },
  { title: "Encerramento", text: "Comparação entre início e fim e um plano para continuar sozinho." },
];

export const mentoringCompare = {
  course: ["Conversas para todos que vivem a mesma situação", "No seu ritmo, quando quiser", "Práticas abertas e portfólio"],
  mentoring: ["Leitura individual da sua produção", "Ciclo com começo, meio e fim", "Encontros com a Vanessa e plano pessoal"],
};
