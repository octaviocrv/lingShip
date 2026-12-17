/**
 * Tipos únicos do domínio (aluno, aula, produção...). Espelham as tabelas do banco
 * (supabase/migrations) em camelCase. Telas e repositórios usam ESTES tipos, nunca as linhas cruas.
 */
export type Role = "student" | "teacher" | "admin";
export type StudentStatus = "active" | "paused" | "ended";
export type PublishStatus = "draft" | "published" | "archived";
export type ProductionKind = "speaking" | "writing" | "retelling" | "listening" | "storytelling" | "argument" | "other";

export const productionKindLabel: Record<ProductionKind, string> = {
  speaking: "Fala",
  writing: "Escrita",
  retelling: "Reconto",
  listening: "Escuta",
  storytelling: "História",
  argument: "Argumentação",
  other: "Outros",
};

export const studentStatusLabel: Record<StudentStatus, string> = {
  active: "Ativo",
  paused: "Pausado",
  ended: "Encerrado",
};

export type Session = {
  userId: string;
  role: Role;
  fullName: string;
  email: string;
  /** id do cadastro em `students` (só para aluno) */
  studentId: string | null;
  /** URL assinada da foto de perfil (3 h), se houver */
  avatarUrl?: string | null;
  /** true somente no modo demonstração (nenhum dado é real) */
  demo: boolean;
};

export type StudentSummary = {
  id: string;
  fullName: string;
  displayName: string;
  email: string | null;
  status: StudentStatus;
  isMinor: boolean;
  hasAccount: boolean;
  sessions: number;
  productions: number;
  /** produções + encontros ainda em rascunho (a professora precisa publicar) */
  drafts: number;
  /** data (aaaa-mm-dd) do último encontro registrado */
  lastSessionOn: string | null;
};

export type Production = {
  id: string;
  kind: ProductionKind;
  title: string | null;
  content: string;
  occurredOn: string | null;
  status: PublishStatus;
  source: "import" | "student" | "teacher";
  sessionId: string | null;
  /** quando é uma correção/reescrita: a produção original (que nunca é alterada) */
  revisionOf: string | null;
  /** quem/como revisou: "Correção da Vanessa", "Versão revisada"... */
  revisionNote: string | null;
  /** temas que atravessam o percurso (trabalho, viagens...) */
  tags: string[];
  /** livro, vídeo, filme... trabalhado nessa produção */
  referenceId: string | null;
  position: number;
};

export type ReferenceKind = "book" | "film" | "video" | "talk" | "program" | "song" | "article" | "other";

export const referenceKindLabel: Record<ReferenceKind, string> = {
  book: "Livro",
  film: "Filme",
  video: "Vídeo",
  talk: "Palestra",
  program: "Programa",
  song: "Música",
  article: "Texto",
  other: "Referência",
};

/** Livro, vídeo, filme... que apareceu nos encontros. */
export type StudyReference = { id: string; kind: ReferenceKind; title: string; creator: string | null; note: string | null };

/** Foto de um registro (página do caderno, aula). `url` é assinada e temporária. */
export type StudentMedia = {
  id: string;
  sessionId: string | null;
  productionId: string | null;
  referenceId: string | null;
  url: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  /** data do encontro a que a foto pertence */
  date: string | null;
};

/** Momento marcante do percurso, escrito e publicado pela professora. */
export type Milestone = {
  id: string;
  occurredOn: string;
  title: string;
  body: string | null;
  /** trecho literal de uma produção do aluno */
  quote: string | null;
  productionId: string | null;
  mediaId: string | null;
};

export type SessionLog = {
  id: string;
  heldOn: string;
  title: string | null;
  summary: string | null;
  status: PublishStatus;
  productions: Production[];
};

export type TeacherNote = { id: string; topic: string; body: string; createdAt: string };

export type StudentDetail = StudentSummary & {
  goal: string | null;
  occupation: string | null;
  phone: string | null;
  notes: TeacherNote[];
  timeline: SessionLog[];
  /** produções sem encontro ou sem data */
  loose: Production[];
};

/** Resultado padrão das Server Actions de formulário. */
export type ActionState =
  | { ok: true; message: string }
  /** `code` é opcional: `"conflict"` = choque de horário na agenda (a tela abre o diálogo de conflito) */
  | { ok: false; message: string; fieldErrors?: Record<string, string>; code?: "conflict" }
  | null;

/* ----------------------------------------------------------------------------------------- */
/* Cursos                                                                                    */
/* ----------------------------------------------------------------------------------------- */

/** Arquivo anexado (aula, material ou atividade). `url` é assinada e temporária. */
export type AttachmentFile = {
  id: string;
  name: string;
  sizeBytes: number | null;
  mimeType: string | null;
  url: string | null;
};

export type CourseLesson = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  position: number;
  videoName: string | null;
  /** URL assinada do vídeo (só quando há vídeo e a leitura é permitida) */
  videoUrl: string | null;
  attachments: AttachmentFile[];
  /** aula concluída pelo aluno logado (sempre false na visão da professora) */
  done: boolean;
};

export type CourseModule = { id: string; title: string; position: number; lessons: CourseLesson[] };

/** Linha de curso nas listas (professora e aluno). */
export type CourseSummary = {
  id: string;
  title: string;
  description: string | null;
  status: PublishStatus;
  coverUrl: string | null;
  modules: number;
  lessons: number;
  /** aulas concluídas pelo aluno logado */
  done: number;
  /** alunos com o curso liberado (visão da professora) */
  students: number;
};

export type CourseDetail = Omit<CourseSummary, "modules" | "lessons" | "done" | "students"> & {
  coverPath: string | null;
  modules: CourseModule[];
};

/** Aluno na tela de liberação do curso. */
export type CourseStudent = { id: string; name: string; photoUrl: string | null; hasAccess: boolean; done: number };

/* ----------------------------------------------------------------------------------------- */
/* Conteúdos: materiais e atividades para todos os alunos                                    */
/* ----------------------------------------------------------------------------------------- */

export type ContentType = "material" | "activity";

export const contentTypeLabel: Record<ContentType, string> = { material: "Material", activity: "Tarefa" };

/** Entrega do aluno em uma atividade. `fileUrl` é assinada e temporária. */
export type Submission = {
  feedback?: string | null;
  id: string;
  body: string | null;
  fileName: string | null;
  fileUrl: string | null;
  submittedAt: string;
};

/** Para quem um material ou tarefa vale: todos os alunos ou só os escolhidos. */
export type ContentAudience = "all" | "selected";

/** Material ou atividade, no mesmo formato para listas e telas de edição. */
export type ContentItem = {
  audience: ContentAudience;
  /** alunos escolhidos (só a professora recebe a lista; para o aluno vem vazia) */
  recipientIds: string[];
  /** o único destinatário, quando há exatamente um (liga o encontro e a ficha do aluno) */
  studentId?: string | null;
  sessionId?: string | null;
  type: ContentType;
  id: string;
  title: string;
  /** descrição do material ou enunciado da atividade */
  description: string | null;
  /** link externo (só material) */
  url: string | null;
  /** prazo aaaa-mm-dd (só atividade) */
  dueOn: string | null;
  status: PublishStatus;
  createdAt: string;
  /** última alteração (a lista da professora mostra "Atualizado há…") */
  updatedAt: string;
  attachments: AttachmentFile[];
  /** entregas recebidas (visão da professora) */
  deliveries: number;
  /** entrega do aluno logado (visão do aluno) */
  submission: Submission | null;
};

/** Entrega listada para a professora. */
export type DeliveryRow = Submission & { studentId: string; studentName: string };

/* ----------------------------------------------------------------------------------------- */
/* Revisão espaçada (flashcards)                                                             */
/* ----------------------------------------------------------------------------------------- */

export type FlashcardCategory = "vocabulary" | "expression" | "structure";
export type FlashcardStatus = "active" | "paused";
export type ReviewResult = "again" | "good";

export const flashcardCategoryLabel: Record<FlashcardCategory, string> = {
  vocabulary: "Vocabulário",
  expression: "Expressão",
  structure: "Estrutura",
};

/** Intervalo de cada etapa (dias), igual à função review_flashcard() do banco. Etapa 0 = novo. */
export const reviewIntervals = [0, 1, 3, 7, 14, 30] as const;

export const reviewStepLabel = (step: number) =>
  step <= 0 ? "Novo" : step >= reviewIntervals.length - 1 ? "Revisar depois (30 dias)" : `${reviewIntervals[step]} dia${reviewIntervals[step] > 1 ? "s" : ""}`;

export type Flashcard = {
  id: string;
  studentId: string;
  sessionId: string | null;
  front: string;
  back: string;
  example: string | null;
  category: FlashcardCategory;
  status: FlashcardStatus;
  /** etapa da agenda (0 = novo ... 5 = 30 dias) */
  step: number;
  /** aaaa-mm-dd da próxima revisão */
  dueOn: string;
  lastReviewedAt: string | null;
  createdAt: string;
};

/** Resumo das respostas (últimos 30 dias). */
export type ReviewStats = { attempts: number; good: number; again: number };
