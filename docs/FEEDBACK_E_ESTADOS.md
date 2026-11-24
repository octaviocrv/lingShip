# Padrão de feedback: erros, vazios, carregando e avisos

Um só kit para toda a plataforma (site, login, aluno, professora, administração). Código em `src/components/feedback/`; textos em `src/config/messages.ts`.

## Regras de escrita

1. Diga o que aconteceu em linguagem de gente. Nada de "erro 500", código ou `error.message`.
2. Diga o que a pessoa pode fazer agora (tentar de novo, conferir um campo, falar com a Vanessa).
3. Tom acolhedor e direto; não culpe quem usa ("não conseguimos" em vez de "você errou").
4. O detalhe técnico vai para o registro (`console.error`/servidor), nunca para a tela.

## Peças

| Peça | Quando usar |
| --- | --- |
| `Notice` (`info`, `success`, `warning`, `error`) | Aviso em linha: resultado de login, formulário, painel. Ícone + título curto + explicação + ação. `scale="em"` nas telas dimensionadas em `em` (login). Erro usa `role="alert"`. |
| `ActionFeedback` | Resultado de uma Server Action (`ActionState`): sucesso verde, "confira os campos" âmbar, falha coral. Região `aria-live`. |
| `Field` (`components/ui/form/text-field`) | Erro de campo, com ícone, ligado ao input por `aria-describedby="<id>-erro"`. |
| `EmptyState` (`page` ou `inline`) | Lista, tabela ou tela vazia: diz por que está vazio e o que fazer. Nunca deixe em branco. |
| `Spinner`, `Btn loading` | Ação em andamento: o botão fica bloqueado, com `aria-busy`, e mostra o rótulo no gerúndio ("Salvando"). |
| `Skeleton`, `PageSkeleton` | Carregamento de tela: mostra a forma do conteúdo. Usado nos `loading.tsx`. |
| `ErrorState` | Erro inesperado (nos `error.tsx`): mensagem humana, "Tentar de novo" e código curto para a equipe. |

## Onde está aplicado

- **Login e definir senha:** avisos por tipo (credenciais incorretas, validação, muitas tentativas, sem conexão, acesso ainda não aberto, link vencido, e-mail de recuperação enviado), erro de campo com ícone, botão com carregamento.
- **Áreas aluno, professora e administração:** `loading.tsx` (esqueleto), `error.tsx` (tela de erro com retry) e `not-found.tsx` (404 dentro da moldura da área).
- **Raiz:** `not-found.tsx` (404 da marca) e `global-error.tsx` (falha do layout raiz).
- **Formulários e botões de ação:** cadastro de aluno, convite, publicação, registro de produção.
- **Estados vazios:** alunos, ficha do aluno, percurso, módulos "Em breve", painel da professora e todas as listas da administração.

## Como aplicar em uma tela nova

```tsx
// lista vazia
<EmptyState size="inline" icon={Users} title={messages.empty.students.title} description={messages.empty.students.description} />

// formulário com Server Action
const [state, action, pending] = useActionState(minhaAction, null);
<Btn type="submit" loading={pending}>Salvar</Btn>
<ActionFeedback state={state} />

// aviso pontual
<Notice tone="warning" title="Falta um dado">Explique o que fazer.</Notice>
```

Textos novos entram em `messages.ts` (ou no `content/` da própria área, como o login) e seguem as regras acima. Ao conectar um módulo que hoje mostra "Em breve", remova-o de `features/platform/pending/modules.ts`.
