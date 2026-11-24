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
  /** Plataforma (protótipo de demonstração, dados fictícios). */
  platform: {
    root: "/plataforma",
    student: {
      home: student,
      classes: `${student}/aulas`,
      exercises: `${student}/exercicios`,
      exercise: (id: string) => `${student}/exercicios/${id}`,
      materials: `${student}/materiais`,
      // MVP futuro: a página Explorar está preservada, mas fica fora da primeira entrega.
      // explore: `${student}/explorar`,
      conversations: `${student}/conversas`,
      conversation: (slug: string) => `${student}/conversas/${slug}`,
      courses: `${student}/cursos`,
      course: (slug: string) => `${student}/cursos/${slug}`,
      /** aula do curso; `number` começa em 1 ("Aula 4") */
      lesson: (slug: string, number: number) => `${student}/cursos/${slug}/aulas/${number}`,
      journey: `${student}/percurso`,
      mentoring: `${student}/mentoria`,
      purchases: `${student}/compras`,
      settings: `${student}/configuracoes`,
    },
    /** administração técnica e métricas (papel `admin`: conta técnica separada) */
    admin: {
      home: admin,
      students: `${admin}/alunos`,
      student: (id: string) => `${admin}/alunos/${id}`,
      users: `${admin}/acessos`,
      content: `${admin}/conteudo`,
      activity: `${admin}/atividade`,
      system: `${admin}/sistema`,
    },
    teacher: {
      home: teacher,
      contents: `${teacher}/conteudos`,
      newContent: `${teacher}/conteudos/novo`,
      content: (slug: string) => `${teacher}/conteudos/${slug}`,
      courses: `${teacher}/cursos`,
      course: (slug: string) => `${teacher}/cursos/${slug}`,
      students: `${teacher}/alunos`,
      mentoring: `${teacher}/mentoria`,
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
