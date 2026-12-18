/** Tipos e coleções do acervo. Os registros começam vazios. */

export type SituationId = "conversas" | "trabalho" | "leitura" | "confianca" | "filmes";

export const situations: { id: SituationId; label: string }[] = [
  { id: "conversas", label: "Conversas do dia a dia" },
  { id: "trabalho", label: "Trabalho" },
  { id: "leitura", label: "Leitura" },
  { id: "confianca", label: "Confiança" },
  { id: "filmes", label: "Filmes e séries" },
];

export const situationLabel = (id: SituationId) => situations.find((s) => s.id === id)?.label ?? id;

/** Status editorial (seção IX do documento de direção). */
export type EditorialStatus = "ideia" | "roteiro" | "gravado" | "revisao" | "publicado";

export const editorialStatuses: { id: EditorialStatus; label: string }[] = [
  { id: "ideia", label: "Ideia" },
  { id: "roteiro", label: "Roteiro" },
  { id: "gravado", label: "Gravado" },
  { id: "revisao", label: "Em revisão" },
  { id: "publicado", label: "Publicado" },
];

export type Access = { kind: "gratuito" } | { kind: "assinatura" } | { kind: "avulso"; price: number };

export type Autonomy = "Conhecer" | "Testar" | "Variar" | "Transferir";

export type Conversation = {
  slug: string;
  question: string;
  /** frase curta que aparece no card, como o aluno descreveria a situação */
  hook: string;
  situations: SituationId[];
  format: "Vídeo" | "Áudio" | "Ficha";
  minutes: number;
  access: Access;
  cover: string;
  series?: string;
  related: string[];
  status: EditorialStatus;
  updated: string;
  saves: number;
  views: number;
  /** campos internos do acervo: o aluno não vê */
  internal: {
    difficulty: string;
    transformation: string;
    strategies: string[];
    audiences: string[];
    autonomy: Autonomy;
  };
};

export const series: { slug: string; title: string; cover: string }[] = [];

export const seriesTitle = (slug?: string) => series.find((s) => s.slug === slug)?.title;

export const conversations: Conversation[] = [];

export const publishedConversations = conversations.filter((c) => c.status === "publicado");

export const getConversation = (slug: string) => conversations.find((c) => c.slug === slug);

export function illustrativeBody(_c: Conversation) {
  void _c;
  return { scene: '', why: '', welcome: '', steps: [] as {title: string; text: string}[], examples: [] as {context: string; text: string}[], experience: '', observe: [] as string[] };
}

/* Cursos */

export type CourseLesson = {
  question: string;
  conversation?: string;
  practice?: string;
  /** duração da aula; nas ligadas a uma conversa, vale a duração da conversa */
  minutes?: number;
  /** linha de apoio na lista de aulas (o que acontece nessa aula) */
  summary?: string;
};

/** Módulo: um grupo de aulas-pergunta em torno de um mesmo movimento do curso. */
export type CourseModule = { title: string; summary: string; lessons: CourseLesson[] };

export type Course = {
  slug: string;
  title: string;
  cover: string;
  price: number;
  status: "publicado" | "rascunho";
  enrolled: number;
  completed: number;
  forWho: string;
  today: string;
  after: string;
  modules: CourseModule[];
  /** todas as aulas em sequência (derivado dos módulos; o painel da professora usa esta lista) */
  lessons: CourseLesson[];
};

export const courses: Course[] = [];

export const getCourse = (slug: string) => courses.find((c) => c.slug === slug);

/** Duração da aula: a da conversa ligada ou a definida na aula. */
export const lessonMinutes = (lesson: CourseLesson) =>
  (lesson.conversation ? getConversation(lesson.conversation)?.minutes : undefined) ?? lesson.minutes ?? 10;
