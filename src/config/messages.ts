/**
 * Catálogo central de mensagens ao usuário (erros, estados vazios e carregamento).
 *
 * Regras de escrita, para qualquer texto novo:
 *  - diga o que aconteceu em linguagem de gente, sem termo técnico, código ou "erro 500";
 *  - diga o que a pessoa pode fazer agora (tentar de novo, conferir um campo, falar com a Vanessa);
 *  - tom acolhedor e direto, sem culpar quem usa ("não conseguimos" em vez de "você errou");
 *  - nunca mostre `error.message` do sistema: ele vai para o registro, não para a tela.
 */
export const messages = {
  error: {
    generic: "Algo não saiu como esperado. Tente novamente em instantes.",
    network: "Não conseguimos falar com o servidor. Confira sua conexão com a internet e tente de novo.",
    saveFailed: "Não foi possível salvar agora. Nada foi perdido: tente novamente em instantes.",
    loadFailed: "Não foi possível carregar essas informações agora. Tente atualizar a página.",
    session: "Sua sessão terminou. Entre de novo para continuar de onde parou.",
    checkFields: "Confira os campos destacados e tente de novo.",
    page: {
      title: "Esta página não carregou",
      description: "Algo deu errado do nosso lado e já ficou registrado. Tente de novo; se continuar, avise a equipe da Lingship.",
    },
    notFound: {
      title: "Não encontramos esta página",
      description: "O endereço pode ter mudado ou a página não existe mais. Volte ao início e continue de lá.",
    },
  },
  /** Recurso ainda não ligado: o botão aparece, mas só avisa (toast "info"). */
  notImplemented: {
    title: "Ainda não implementado",
    description: "Essa função ainda não está disponível. Assim que estiver pronta, ela aparece aqui.",
  },
  lesson: {
    noLinkTitle: "Não é possível abrir a aula",
    /** `name` = primeiro nome do aluno */
    noLink: (name: string) => `O link da aula de ${name} ainda não foi criado. Cadastre o link do Google Meet para poder entrar.`,
    conflictTitle: "Não foi possível agendar a aula",
    /** `when` = "quinta (11/12), às 10h" */
    conflict: (name: string, when: string) => `Você já tem uma aula com ${name} ${when}. Escolha outro horário ou remarque a existente.`,
    conflictAction: "Escolher outro horário",
    saveLinkFailedTitle: "Não foi possível salvar o link",
    linkSaved: "Link da aula salvo",
    agendaFailedTitle: "Não foi possível carregar a agenda",
    agendaFailed: "Ocorreu um problema ao buscar suas aulas. Tente novamente.",
  },
  loading: {
    default: "Carregando",
    saving: "Salvando",
  },
  empty: {
    students: {
      title: "Nenhum aluno cadastrado ainda",
      description: "Use “Novo aluno” para cadastrar o primeiro. O acesso é liberado depois, por convite.",
    },
    studentsFilter: {
      title: "Nenhum aluno neste filtro",
      description: "Tente outro filtro ou limpe a busca para ver todos.",
    },
    productions: {
      title: "Nada por aqui ainda",
      description: "Registre sua primeira prática ao lado, ou aguarde a Vanessa publicar as dos seus encontros.",
    },
    timeline: {
      title: "Nenhum encontro registrado",
      description: "Quando houver um encontro, ele aparece aqui com o que foi feito.",
    },
    activity: {
      title: "Nenhuma alteração registrada",
      description: "Assim que alguém alterar dados de alunos, o registro aparece aqui.",
    },
    accounts: {
      title: "Todos os alunos já têm conta",
      description: "Não há cadastros aguardando acesso.",
    },
    module: {
      title: "Em breve por aqui",
      description: "Estamos conectando esta parte da plataforma aos seus dados reais. Assim que estiver pronta, ela aparece aqui sem você precisar fazer nada.",
    },
  },
} as const;
