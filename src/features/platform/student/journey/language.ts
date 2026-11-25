/**
 * O que aparece, literalmente, nos textos do aluno. Cada marca é um padrão de palavras
 * (não é correção nem avaliação): se o padrão está na frase, a frase vira evidência e é
 * mostrada ao aluno exatamente como ele produziu. Ninguém recebe nota por isso.
 *
 * Limites conhecidos (aparecem na explicação da tela): a busca é por palavras, então pode
 * marcar um uso que a Vanessa leria de outro jeito, e não reconhece uma estrutura escrita
 * com outra grafia. Por isso cada marca sempre vem com as frases que a originaram.
 */

export type MarkGroup = "organizacao" | "frases" | "interacao";

export const markGroupLabel: Record<MarkGroup, string> = {
  organizacao: "Como você liga as ideias",
  frases: "Como você monta as frases",
  interacao: "Opinar e conversar",
};

export const markGroupHint: Record<MarkGroup, string> = {
  organizacao: "Palavras que ligam uma ideia à outra: somar, mostrar contraste, explicar o motivo, pôr em ordem.",
  frases: "Os tempos do verbo que aparecem nas suas frases.",
  interacao: "Dar opinião, perguntar, imaginar situações.",
};

export type MarkDef = {
  id: string;
  group: MarkGroup;
  label: string;
  /** exemplos de palavras procuradas (mostrados na explicação) */
  sample: string;
  /** devolve os trechos encontrados na frase (vazio = não aparece) */
  find: (sentence: string) => string[];
};

const IRREGULAR_PAST = [
  "was", "were", "went", "had", "did", "saw", "made", "took", "got", "came", "said", "told", "thought", "bought",
  "ate", "left", "felt", "knew", "met", "found", "gave", "wrote", "spoke", "began", "became", "brought", "built",
  "caught", "chose", "drank", "drove", "fell", "forgot", "grew", "heard", "kept", "lost", "paid", "ran", "rode",
  "sang", "sat", "slept", "spent", "stood", "swam", "taught", "understood", "woke", "won", "wore", "broke", "sent",
];
/** palavras terminadas em -ed que não são passado */
const NOT_PAST = new Set([
  "need", "speed", "indeed", "feed", "seed", "bleed", "proceed", "succeed", "exceed", "hundred", "breed", "greed",
  "embed", "shred", "naked", "wicked", "sacred", "kindred", "interested", "tired", "bored", "excited", "married",
  "scared", "worried", "used", "red", "bed", "shed", "wed", "fed", "led", "ted", "ed",
]);
const PARTICIPLES =
  "been|done|seen|gone|made|had|taken|eaten|written|spoken|known|met|got|gotten|read|heard|found|bought|left|felt|thought|told|said|become|come|run|won|lost|given|chosen|forgotten|learned|learnt|lived|worked|tried|watched|visited|studied|played|traveled|travelled|started|finished|changed";
const ING_NOT_VERB = new Set([
  "amazing", "interesting", "boring", "exciting", "annoying", "surprising", "something", "nothing", "everything",
  "anything", "morning", "evening", "thing", "king", "ring", "spring", "building", "wedding", "during", "ceiling",
  "relaxing", "charming", "disgusting", "frightening", "terrifying", "embarrassing", "confusing", "tiring",
]);

const words = (re: RegExp) => (s: string) => [...s.matchAll(re)].map((m) => m[0]);

/** Ordem de exibição: dentro de cada grupo, do mais comum para o mais elaborado. */
export const MARKS: MarkDef[] = [
  { id: "adicao", group: "organizacao", label: "Somar ideias", sample: "and, also, besides, moreover", find: words(/\b(and|also|besides|moreover|furthermore|in addition)\b/gi) },
  { id: "contraste", group: "organizacao", label: "Mostrar contraste", sample: "but, however, although, instead", find: words(/\b(but|however|although|even though|though|on the other hand|instead|despite|whereas)\b/gi) },
  { id: "causa", group: "organizacao", label: "Explicar o motivo", sample: "because, so, therefore, that's why", find: words(/\b(because|therefore|that['’]s why|as a result|due to|since|so)\b/gi) },
  { id: "sequencia", group: "organizacao", label: "Contar em ordem", sample: "first, then, after that, finally", find: words(/\b(first|then|after that|afterwards|finally|later|next|meanwhile|in the end|at the end|before|after)\b/gi) },
  { id: "condicao", group: "organizacao", label: "Dizer “se...”", sample: "if, unless, in case", find: words(/\b(if|unless|in case)\b/gi) },
  { id: "exemplo", group: "organizacao", label: "Dar exemplos", sample: "for example, for instance, such as", find: words(/\b(for example|for instance|such as)\b/gi) },

  {
    id: "passado",
    group: "frases",
    label: "Passado",
    sample: "went, was, worked, studied",
    find: (s) =>
      [...s.matchAll(/\b[\p{L}'’]+\b/gu)]
        .map((m) => m[0])
        .filter((w) => {
          const l = w.toLowerCase();
          if (IRREGULAR_PAST.includes(l)) return true;
          return l.length >= 5 && l.endsWith("ed") && !NOT_PAST.has(l);
        }),
  },
  {
    id: "andamento",
    group: "frases",
    label: "Ação em andamento",
    sample: "I'm working, she was reading",
    find: (s) =>
      [...s.matchAll(/\b(am|is|are|was|were|i['’]m|you['’]re|we['’]re|they['’]re|he['’]s|she['’]s|it['’]s)\s+(\p{L}+ing)\b/giu)]
        .filter((m) => !ING_NOT_VERB.has(m[2].toLowerCase()))
        .map((m) => m[0]),
  },
  { id: "futuro", group: "frases", label: "Futuro", sample: "will, going to", find: words(/\b(will|won['’]t|going to|gonna|\p{L}+['’]ll)\b/giu) },
  { id: "perfeito", group: "frases", label: "O que já aconteceu até agora (have + verbo)", sample: "I have been, she has seen", find: words(new RegExp(`\\b(have|has|['’]ve|haven['’]t|hasn['’]t)\\s+(never\\s+|ever\\s+|already\\s+|just\\s+|not\\s+)?(${PARTICIPLES})\\b`, "gi")) },
  { id: "modais", group: "frases", label: "Poder e ter que", sample: "can, could, should, must, have to", find: words(/\b(can['’]t|cannot|can|couldn['’]t|could|shouldn['’]t|should|must|might|may|have to|has to|had to)\b/gi) },
  { id: "comparacao", group: "frases", label: "Comparar", sample: "bigger than, more ... than, the best", find: words(/\b(\p{L}+er than|more \p{L}+ than|less \p{L}+ than|the most|the least|the best|the worst|as \p{L}+ as)\b/giu) },
  { id: "relativas", group: "frases", label: "Explicar quem ou qual (who, which)", sample: "the man who..., a book which...", find: words(/(?<=\p{L}\s)(who|which|whose)\b/giu) },

  { id: "opiniao", group: "interacao", label: "Dar opinião", sample: "I think, in my opinion, I believe", find: words(/\b(i think|i believe|in my opinion|i guess|i feel that|i agree|i disagree|for me)\b/gi) },
  { id: "hipotese", group: "interacao", label: "Imaginar e desejar (would)", sample: "would, I'd like", find: words(/\b(would|wouldn['’]t|i['’]d like|i['’]d love)\b/gi) },
  { id: "perguntas", group: "interacao", label: "Fazer perguntas", sample: "frases que terminam com ?", find: (s) => (/\?\s*$/.test(s.trim()) ? ["?"] : []) },
];

export const markById = new Map(MARKS.map((m) => [m.id, m]));

/** Divide o texto em frases (pontuação final ou quebra de linha). */
export function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}]/u.test(s));
}

const TOKEN = /[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu;

/** Palavras do texto, em minúsculas e com apóstrofo normalizado. */
export function tokensOf(text: string): string[] {
  return (text.match(TOKEN) ?? []).map((t) => t.toLowerCase().replace(/’/g, "'"));
}
