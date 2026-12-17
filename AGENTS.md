# Diretriz permanente dos painéis da LingShip

- **Professora** é o painel pedagógico. Exiba aulas, agenda, atividades, materiais, produções, evolução e acompanhamento dos alunos. Nos cancelamentos, informe a situação da aula e da reposição.
- **Administração** concentra a análise da operação e toda a gestão financeira. Mensalidades, preços, descontos, pagamentos, cobranças, receita e métricas monetárias por aluno ou agregadas pertencem a **Administração → Métricas → Financeiro**.
- A área aberta determina o conteúdo exibido, inclusive quando a mesma pessoa tem acesso aos dois painéis. No painel pedagógico, o menu da conta pode oferecer **Ir para a Administração**. Carregue valores, resumos e ações financeiras apenas dentro da Administração, com autorização no servidor e no banco.
- Ao criar ou alterar páginas, cards, menus, notificações e exportações, aplique essa divisão também aos componentes compartilhados e às versões móveis.
- Para avisos e blocos de instruções, reutilize `Notice` de `src/components/feedback/notice.tsx`, seguindo o visual do aviso “Tarefas e Treinamentos agora são separados”. Evite criar estilos próprios para esses blocos.

# Categorias dos alunos (regra provisória, definida em 05/12/2026)

Até segunda ordem, os alunos são separados em categorias pela **frequência semanal** das aulas:

| Frequência | Categoria  |
|------------|------------|
| 1x por semana | Flow       |
| 2x por semana | Momentum   |
| 3x por semana | Expand     |
| 4x por semana | Accelerate |
| 5x por semana | Immerse    |

- **Fonte única:** `src/config/plan-tiers.ts` (`planTiers`, `tierFor`). Para mudar nomes ou faixas, altere só esse arquivo e esta tabela. Frequência fora de 1 a 5, ou plano encerrado, fica **sem categoria** (nenhum selo é inventado).
- **Origem do dado:** a frequência vem da condição vigente do aluno (`student_plans.weekly_lessons`); sem plano cadastrado, conta os horários fixos semanais ativos. A leitura passa pela função `student_weekly_frequency()` (equipe vê todos, aluno vê só a si), que devolve **apenas a frequência, nunca valores**. Assim a categoria pode aparecer nos dois painéis e no espaço do aluno sem abrir `payments` nem `student_plans`.
- **Onde aparece:** selo `TierPill` na lista e na ficha do aluno (professora), em Cadastros e acessos e em Mensalidades (administração), no início, no perfil e em Pagamentos do aluno, e na exportação de alunos. Em novas telas que listem ou detalhem um aluno, mostre a categoria com o mesmo componente.
- A categoria é **rótulo de frequência**, não preço: valores continuam só em Administração → Métricas → Financeiro (e, para o próprio aluno, em Configurações → Pagamentos).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
