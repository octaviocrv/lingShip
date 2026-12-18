/**
 * Regras do contrato de aulas particulares da LingShip (modelo usado pela professora).
 * Ficam num lugar só para a tela, os cálculos e os avisos usarem os mesmos números.
 * Sem dado pessoal: aqui é só a regra, não o contrato assinado de ninguém.
 */
export const contractPolicy = {
  /** 4.1: pagamento antecipado, todo dia 05 */
  dueDay: 5,
  /** 6.1 e 6.4: aviso mínimo (horas) para ter direito à reposição; menos que isso = aula cobrada */
  cancelNoticeHours: 24,
  /** 6.3: cada aula pode ser remarcada uma única vez */
  maxReschedulesPerLesson: 1,
  /** 6.2: a reposição acontece dentro do mesmo mês */
  replaceWithinSameMonth: true,
  /** 7.1: aviso prévio (dias) para rescindir ou não renovar */
  noticeDays: 30,
  /** 7.3: multa sobre os meses restantes se o plano for encerrado antes do fim */
  earlyTerminationRate: 0.15,
  /** 5.1: recesso remunerado por ano (dias), em julho e dezembro */
  recessDaysPerYear: 30,
  recessMonths: [7, 12],
  /** 1: duração padrão da aula (minutos) */
  lessonMinutes: 60,
} as const;

/** Resumo em linguagem simples, para a professora consultar sem abrir o contrato. */
export const contractRules: { clause: string; text: string }[] = [
  { clause: "4.1", text: "Pagamento antecipado, todo dia 05." },
  { clause: "4.2", text: "Começou no meio do mês: paga na hora o proporcional até o próximo dia 05." },
  { clause: "5", text: "Recesso remunerado de 30 dias por ano (15 em julho, 15 em dezembro). As aulas do mês são reorganizadas, não perdidas." },
  { clause: "6.1 e 6.4", text: "Cancelou com 24h ou mais: tem reposição. Com menos de 24h ou falta: aula cobrada, sem reposição." },
  { clause: "6.2 e 6.3", text: "Reposição dentro do mesmo mês, e cada aula só pode ser remarcada uma vez." },
  { clause: "6.5", text: "Atraso do aluno é descontado da própria aula (não estende o horário)." },
  { clause: "7.1 e 7.2", text: "Rescindir ou não renovar: avisar com 30 dias. Sem aviso, o período é cobrado." },
  { clause: "7.3", text: "Encerrar antes do fim do plano: multa de 15% sobre os meses restantes." },
  { clause: "8.2", text: "Inadimplência pode suspender as aulas até o pagamento." },
];
