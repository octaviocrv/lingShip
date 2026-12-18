# Permissões e estrutura do banco

Esta é a referência técnica da plataforma. Ela não aparece no menu da Professora. O estado efetivo das políticas fica nas migrações SQL e no Supabase; este documento explica a organização e como verificá-la sem mostrar dados pessoais.

## Áreas e acesso

| Área | Quem acessa | Dados e ações principais |
| --- | --- | --- |
| Aluno | Conta com papel `student` | Seu cadastro, cursos e aulas publicados e liberados, materiais destinados a ele e seu progresso. Não acessa outros alunos, observações privadas nem gestão. |
| Professora | Conta com papel `teacher` | Cursos, conteúdos, alunos, mentoria, métricas, cadastros e convites. As funções de gestão usam as mesmas tabelas da plataforma sob as políticas RLS. |
| Financeiro | A professora identificada em `finance_owner` | Condições, mensalidades, pagamentos, recebimentos, histórico e referências financeiras. `can_manage_finance()` controla a leitura e as alterações. |

O painel e o login separados de Administração foram retirados. A conta antiga de Auth foi excluída em 18/12/2026 após a publicação da gestão na área da Professora e a verificação de que ela não possuía vínculos com alunos nem com `finance_owner`. O enum `app_role` e funções com nomes `admin_*` permanecem por compatibilidade com migrações e chamadas existentes; eles não indicam um painel separado. O código da aplicação aceita para login apenas perfis `student` e `teacher`.

## Onde os dados ficam

| Grupo | Tabelas principais |
| --- | --- |
| Identidade e alunos | `auth.users`, `profiles`, `students`, `consents` |
| Cursos e publicação | `courses`, `course_modules`, `lessons`, `attachments`, `course_access`, `lesson_progress` |
| Conteúdos e atividades | `materials`, `assignments`, `submissions`, `material_recipients`, `assignment_recipients`, `reading_progress` |
| Histórico pedagógico e mentoria | `sessions`, `productions`, `production_history`, `teacher_notes`, `study_references`, `student_media`, `learning_milestones`, `lesson_links`, `lesson_slots`, `lesson_changes` |
| Financeiro | `finance_owner`, `student_plans`, `payments`, `payment_revisions`, `financial_rates`, `finance_november_review`, `finance_source_totals`, `recess_periods` |
| Auditoria | `audit_events` |

As migrações estão em [`supabase/migrations/`](../supabase/migrations/). A remoção de uma tela ou login não apaga essas tabelas, suas linhas ou o histórico de migrações. Fotos e arquivos ficam no Supabase Storage; o caminho da foto de perfil fica em `profiles.avatar_path`.

## Como conferir

- `npm run db:test` aplica as migrações em um banco de teste isolado e verifica RLS para aluno, professora e acesso financeiro.
- No Supabase, consulte as políticas das tabelas e as funções `is_teacher()`, `is_admin()` e `can_manage_finance()`. A função `admin_security()` fornece o inventário de RLS e migrações, mas não precisa de uma tela no produto.
- Use `src/server/auth/session.ts` para o papel exigido por rota e `src/server/auth/finance.ts` para a restrição financeira. O RLS do banco continua sendo a proteção dos dados.

Não coloque chaves, senhas, lista de pessoas ou valores financeiros neste documento.
