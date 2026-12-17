/**
 * Endereços das páginas do site e da plataforma, num lugar só. Links internos usam estas
 * constantes em vez de texto solto, para que mudar uma rota não quebre links espalhados.
 *
 * `planned` são rotas previstas que ainda não existem: ficam aqui para orientar a evolução,
 * mas nenhum link deve apontar para elas antes de a página ser criada.
 */
const student = "/plataforma/aluno";
const teacher = "/plataforma/professora";
const admin = "/plataforma/admin";

export const routes = {
  home: "/",
  auth: {
    login: "/login",
    setPassword: "/definir-senha",
    /** rota que troca o link do e-mail (convite/recuperação) por uma sessão */
    confirm: "/auth/confirm",
  },
  /** Entrada na aula particular: exige login e redireciona para o Meet do próprio aluno. */
  lesson: (slug: string) => `/aula/${slug}`,
  /** Plataforma (protótipo de demonstração, dados fictícios). */
  platform: {
    root: "/plataforma",
    student: {
      home: student,
      classes: `${student}/aulas`,
      tasks: `${student}/tarefas`,
      /** treinamentos por habilidade (leitura, escuta, escrita, quiz, pronúncia) */
      practice: `${student}/praticar`,
      task: (id: string) => `${student}/tarefas/${id}`,
      materials: `${student}/materiais`,
      /** leitor imersivo de livros (tela cheia, fora da moldura da plataforma) */
      reader: (attachmentId: string) => `/plataforma/leitor/${attachmentId}`,
      // MVP futuro: a página Explorar está preservada, mas fica fora da primeira entrega.
      // explore: `${student}/explorar`,
      conversations: `${student}/conversas`,
      conversation: (slug: string) => `${student}/conversas/${slug}`,
      courses: `${student}/cursos`,
      course: (slug: string) => `${student}/cursos/${slug}`,
      /** aula do curso; no modo demonstração `aula` é o número ("Aula 4"), no real é o id da aula */
      lesson: (slug: string, aula: string | number) => `${student}/cursos/${slug}/aulas/${aula}`,
      journey: `${student}/percurso`,
      /** revisão espaçada (flashcards do dia) */
      review: `${student}/revisao`,
      mentoring: `${student}/mentoria`,
      purchases: `${student}/compras`,
      settings: `${student}/configuracoes`,
      /** cópia dos dados do aluno (JSON, LGPD) */
      myData: `${student}/configuracoes/meus-dados`,
    },
    /** administração técnica e métricas (papel `admin`: conta técnica separada) */
    admin: {
      home: admin,
      metrics: `${admin}/metricas`,
      students: `${admin}/alunos`,
      student: (id: string) => `${admin}/alunos/${id}`,
      users: `${admin}/acessos`,
      content: `${admin}/conteudo`,
      activity: `${admin}/atividade`,
      finance: `${admin}/financeiro`,
      /** mensalidades por aluno: planos, pagamentos, recessos e regras do contrato */
      billing: `${admin}/mensalidades`,
      billingStudent: (id: string) => `${admin}/mensalidades/${id}`,
      system: `${admin}/sistema`,
    },
    teacher: {
      home: teacher,
      // Agenda, horários e link da aula moram num só lugar: Alunos > ficha do aluno > aba Aulas.
      // Sem aluno definido, abre a lista de Alunos para escolher.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      schedule: (studentId?: string, ..._opts: ["link"?]) => (studentId && studentId !== "novo" ? `${teacher}/alunos/${encodeURIComponent(studentId)}?aba=aulas` : `${teacher}/alunos`),
      contents: `${teacher}/conteudos`,
      /** edição de um conteúdo geral em modal sobre a lista (conteúdo exclusivo de aluno usa `content`) */
      editContent: (type: "material" | "activity", id: string) => `${teacher}/conteudos?editar=${type === "material" ? "material" : "atividade"}:${id}`,
      /** edição de um material ou atividade */
      content: (type: "material" | "activity", id: string) => `${teacher}/conteudos/${type === "material" ? "material" : "atividade"}/${id}`,
      courses: `${teacher}/cursos`,
      course: (slug: string) => `${teacher}/cursos/${slug}`,
      students: `${teacher}/alunos`,
      studentDetails: (id: string, tab?: string, contentId?: string) => {
        const query = new URLSearchParams();
        if (tab) query.set("aba", tab);
        if (contentId) query.set("conteudo", contentId);
        return `${teacher}/alunos/${encodeURIComponent(id)}${query.size ? `?${query}` : ""}`;
      },
      mentoring: `${teacher}/mentoria`,
      settings: `${teacher}/configuracoes`,
      student: (id: string) => `${teacher}/alunos/${id}`,
    },
  },
  planned: {
    signUp: "/cadastro",
    forgotPassword: "/recuperar-senha",
  },
} as const;

/** Âncoras da home usadas fora dela. */
export const homeAnchors = {
  contato: `${routes.home}#contato`,
} as const;
