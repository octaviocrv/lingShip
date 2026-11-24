import { siteConfig } from "@/config/site";

/** Textos da tela de login (mesmos da referência "Tela de Login Lingship"). */
export const loginContent = {
  meta: {
    title: `Entrar | ${siteConfig.name}`,
    description: "Acesse a plataforma Lingship e participe da comunidade, das aulas e das práticas.",
  },
  showcase: {
    titleLines: ["Pronto para", "continuar sua"],
    titleHighlight: "jornada em inglês?",
    description: "Acesse a plataforma e participe da comunidade, aulas e práticas.",
    image: {
      // cena mais aberta: a mesma da referência, para telas largas (16:9 e mais)
      wide: { src: "/images/auth/login-escrivaninha-ampla.jpg", width: 1672, height: 941 },
      // cena mais próxima: para telas mais quadradas (16:10 em tela cheia, 4:3), em que o painel fica alto
      close: { src: "/images/auth/login-escrivaninha-proxima.jpg", width: 1536, height: 1024 },
      alt: "Escrivaninha à luz de luminária com livros de inglês, caneca da Lingship e notebook",
    },
  },
  form: {
    eyebrow: "Entre na sua conta",
    title: "Boas-vindas de volta!",
    email: { label: "E-mail", placeholder: "Seu e-mail" },
    password: { label: "Senha", placeholder: "Sua senha" },
    forgotPassword: "Esqueceu sua senha?",
    submit: "Entrar",
    submitting: "Entrando...",
    divider: "Ou entre com",
    providers: { google: "Google", apple: "Apple" },
    signUpQuestion: "Não tem uma conta?",
    signUpCta: "Criar conta",
  },
  errors: {
    emailRequired: "Digite o e-mail da sua conta.",
    emailInvalid: "Esse e-mail parece incompleto. Use o formato nome@exemplo.com.",
    passwordRequired: "Digite sua senha para entrar.",
    invalidCredentials: "O e-mail ou a senha não conferem. Confira os dados e tente de novo. Se esqueceu a senha, use “Esqueceu sua senha?”.",
    rateLimited: "Foram muitas tentativas seguidas. Por segurança, aguarde alguns minutos e tente de novo.",
    noProfile: "Sua conta existe, mas ainda não foi liberada na plataforma. Fale com a Vanessa para concluir o seu acesso.",
    linkExpired: "Este link não vale mais (expirou ou já foi usado). Na tela de login, use “Esqueceu sua senha?” para receber um novo.",
    generic: "Não foi possível concluir agora. Tente novamente em instantes.",
    network: "Não conseguimos falar com o servidor. Confira sua conexão com a internet e tente de novo.",
  },
  /** Título curto de cada tipo de aviso do login (o texto explicativo vem de `errors`/`notices`). */
  noticeTitles: {
    "invalid-credentials": "Não foi possível entrar",
    "invalid-input": "Confira os dados",
    "rate-limited": "Muitas tentativas",
    network: "Sem conexão",
    unavailable: "Acesso ainda não aberto",
  },
  notices: {
    unavailable: `A plataforma da ${siteConfig.name} ainda está sendo preparada. Assim que o acesso abrir, você entra por aqui.`,
    resetTitle: "Confira seu e-mail",
    resetSent: "Se esse e-mail tiver acesso à plataforma, enviamos um link para criar uma nova senha. Pode demorar alguns minutos; olhe também a caixa de spam.",
    emailForReset: "Digite o seu e-mail no campo acima e clique em “Esqueceu sua senha?” de novo, para sabermos onde enviar o link.",
    providerTitle: "Em breve",
    provider: "Entrar com Google ou Apple ainda não está disponível. Por enquanto, use seu e-mail e senha.",
    demo: "Modo demonstração: dados fictícios, sem conta real.",
  },
  setPassword: {
    meta: { title: `Criar senha | ${siteConfig.name}` },
    eyebrow: "Seu acesso",
    title: "Crie sua senha",
    description: "Escolha uma senha para entrar na plataforma. Ela precisa ter pelo menos 10 caracteres.",
    password: { label: "Nova senha", placeholder: "Pelo menos 10 caracteres" },
    confirm: { label: "Repita a senha", placeholder: "Digite a senha de novo" },
    mismatch: "As duas senhas precisam ser iguais. Digite de novo para conferir.",
    submit: "Salvar e entrar",
    submitting: "Salvando...",
    expired: "Este link não vale mais (expirou ou já foi usado). Peça um novo na tela de login.",
    backToLogin: "Voltar para o login",
  },
} as const;
