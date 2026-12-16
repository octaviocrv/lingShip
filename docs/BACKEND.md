# Backend da plataforma (Supabase) — arquitetura e passo a passo

> Atualizado em 23 de novembro de 2026. Complementa o [PLANO-PLATAFORMA.md](PLANO-PLATAFORMA.md).
> Estado: tudo o que não depende da conta do Supabase está pronto e testado; falta só conectar.

## 1. Modos de funcionamento

Definidos em `src/config/env.ts`, somente por variáveis de ambiente.

| Modo | Quando | O que acontece |
| --- | --- | --- |
| `supabase` | `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` preenchidas | Login real, dados reais, papéis conferidos no servidor e no banco. |
| `demo` | Sem Supabase e `NEXT_PUBLIC_DEMO_MODE=true` | Entra direto, dados fictícios, faixa "Protótipo" no topo. Para apresentar e desenvolver telas. Nunca vale com Supabase ligado. |
| `unavailable` | Sem Supabase e sem demo (**padrão**) | Falha fechada: `/plataforma` redireciona para o login com aviso. Garante que produção sem configuração nunca exponha dados de demonstração. |

O `.env.local` desta máquina tem `NEXT_PUBLIC_DEMO_MODE=true` para o desenvolvimento seguir como antes. **Apague essa linha ao conectar o Supabase real.**

## 2. Camadas (e por que assim)

```
Tela (server component)  ->  repositório (server/repositories)  ->  Supabase (RLS do usuário)
Formulário (client)      ->  Server Action (features/*/actions)  ->  requireRole() + zod + Supabase
```

- **`src/proxy.ts`** (Next 16: substitui o `middleware`): renova a sessão e redireciona quem não está logado. Checagem só otimista.
- **`src/server/auth/session.ts`** (camada de acesso): `getSession()` e `requireRole("student" | "teacher")`. O papel vem de `profiles.role`, nunca do navegador. Usado nos layouts, nas páginas e em **toda** Server Action.
- **`src/server/supabase/server.ts`**: cliente em nome do usuário logado (o RLS vale). É o padrão para ler e gravar.
- **`src/server/supabase/admin.ts`**: chave secreta (ignora o RLS). Só para convidar aluno e promover a professora, sempre depois de `requireRole`. Tem `import "server-only"`: se alguém importar no navegador, o build quebra.
- **`src/server/repositories/`**: único lugar que conhece tabelas e colunas. Telas recebem tipos do domínio (`src/domain/types.ts`), nunca linhas cruas. Trocar um módulo de dados fictícios para o banco é mudar o repositório, não a tela.
- **Segurança em três camadas**: proxy (tem sessão?) → `requireRole` (qual papel?) → **RLS no banco** (que linhas?). Esconder botão não é segurança.

## 3. Banco de dados (`supabase/migrations`)

| Migração | Conteúdo |
| --- | --- |
| `…000000_identidade_e_acesso` | `profiles` (papel), `students` (cadastro, existe antes da conta), funções `is_teacher()`/`my_student_id()`, gatilho que cria o perfil e vincula ao cadastro pelo e-mail, RLS. |
| `…000100_ensino_individual` | `sessions` (encontros), `productions` (o que o aluno produziu), `teacher_notes` (privadas), `materials`, `assignments`/`submissions`, `consents` (LGPD), `audit_events`, RLS. |
| `…000200_visao_geral_alunos` | Visão `student_overview` (`security_invoker`) com contagens para a lista da professora. |
| `…20261124000000_area_administrativa` | Funções `admin_*` que devolvem agregados e metadados, nunca conteúdo. |
| `…20261125000000` e `…000100` | `admin` vira **papel** (`profiles.role`), em conta técnica separada; a flag `is_admin` foi removida. |
| `…20261126000000_percurso_do_aluno` | Correção ligada ao original (`productions.revision_of`, o original nunca muda), `tags` (temas), tipo `argument`, `study_references` (livros, vídeos, filmes), `student_media` (fotos no bucket privado `student-media`, pasta `<student_id>/`) e `learning_milestones` (momentos marcantes). RLS igual ao resto: aluno lê só o que é dele e publicado; no Storage só assina URL de foto com linha publicada dele. |
| `…20261127000000_cursos` | Cursos: `courses`, `course_modules`, `lessons`, `attachments` (anexos reaproveitáveis), `course_access` (a professora libera cada curso para alunos específicos) e `lesson_progress`. O aluno só vê curso **publicado e liberado**; o mesmo vale para vídeo e anexos no bucket privado `course-files` (pasta = id do curso). Limite de 50 MB por arquivo (plano gratuito): ao assinar o Pro, subir o limite do bucket e `MAX_UPLOAD_BYTES` em `features/platform/courses/limits.ts`. |
| `…20261127000100_conteudos` | Conteúdos para todos os alunos: `assignments.student_id` passa a aceitar nulo (= todos), uma entrega por aluno (`submissions`), anexos também em materiais e atividades, buckets `content-files` (anexos) e `submission-files` (entregas; o aluno só mexe na própria pasta). |
| `…20261207000000_destinatarios_de_conteudo` | Materiais e tarefas para **um, vários ou todos** os alunos. `materials` e `assignments` ganham `audience` (`all` ou `selected`) e perdem `student_id`; os destinatários ficam em `material_recipients` e `assignment_recipients` (chave `(conteúdo, aluno)` + índice `(aluno, conteúdo)`, o RLS vira uma busca por índice). `selected` sem ninguém não aparece para ninguém (nunca vira "todos"); o aluno só lê a própria linha de destinatário. `set_content_audience` troca os destinatários numa transação e grava só a diferença. Aluno retirado perde o acesso (leitura, anexos, entrega e edição), mas a entrega e a devolutiva ficam guardadas. Os dados antigos (`student_id`) viram destinatários na própria migração. **Aplicar no Supabase real antes de subir esta versão do código.** |
| `…20261128000000_gestao_pedagogica` | Objetivo e foco atual do aluno, histórico automático das transcrições (`production_history`) e exclusões que preservam os registros ligados. |
| `…20261129000000_aulas_particulares` | Link do Meet e endereço curto `/aula/<slug>` por aluno, horários fixos e mudanças pontuais (remarcar, cancelar, extra). A agenda é calculada, não gravada. |
| `…20261130000000_mensalidades` | **Ainda não aplicada no Supabase real.** Planos, pagamentos e recessos (só o admin lê valores) e `lesson_changes.charged` (aula cancelada com menos de 24h). Até ser aplicada, a agenda funciona sem a marcação "cobrada" e as telas de Mensalidades e Financeiro mostram um aviso. |
| `…20261201000000_revisao_espacada` | **Ainda não aplicada no Supabase real.** `flashcards` (cartões por aluno: frente, verso, exemplo, categoria, encontro de origem, ativo/pausado, etapa e próxima data) e `review_attempts` (histórico de respostas). O aluno só lê os próprios cartões ativos e responde pela função `review_flashcard()` (agenda 1, 3, 7, 14 e 30 dias; "de novo" volta para amanhã). O admin vê só agregados por `admin_review_usage()`. Até ser aplicada, a aba Revisão da ficha e a tela Revisão do aluno mostram um aviso. |
| `…20261202000000_equipe_nos_dois_paineis` | **Ainda não aplicada no Supabase real.** `is_teacher()` e `is_admin()` passam a reconhecer a equipe inteira (`teacher` e `admin`): a professora entra no painel de métricas e a administração técnica no painel da professora, sem trocar de conta. Os papéis continuam separados (cada um abre no próprio painel); aluno segue fora dos dois. |

Decisões que valem lembrar:

- **Conta só por convite.** O cadastro público fica desligado (`enable_signup = false`). A professora cadastra o aluno, informa o e-mail e envia o convite pela ficha. Ao aceitar, o gatilho do banco liga a conta ao cadastro pelo e-mail.
- **O papel nunca vem do usuário.** O gatilho cria todo perfil como `student`. Aluno não consegue editar `role` (privilégio de coluna + RLS). A professora é promovida só pelo script `bootstrap:professora`.
- **Tudo nasce como rascunho.** O aluno só enxerga `published`. Isso vale também para o conteúdo importado dos arquivos: a professora revisa e publica pela ficha do aluno.
- **Observações da professora são privadas** (`teacher_notes`): nenhuma política de leitura para aluno.
- **Menor de idade** (`students.is_minor`): o convite só sai com consentimento do responsável registrado em `consents`.

### Teste sem Supabase, sem Docker

```bash
npm run db:test
```

Aplica as migrações em um Postgres em WASM (PGlite) e roda 17 testes de RLS: aluno não vê outro aluno, não lê notas privadas, não vira professora, não entrega em tarefa alheia, anônimo não lê nada. Se existir a carga real (item 5), testa também que ela aplica sem erro e não duplica ao rodar duas vezes. **Não substitui** um teste no Supabase real (Auth, e-mail, Storage).

### Área administrativa (`/plataforma/admin`)

`admin` é um **papel** (`profiles.role`), em conta técnica separada, sem vínculo com `students`. O admin não lê as tabelas de alunos (o RLS não tem política para ele); chama funções do banco que conferem `is_admin()` e devolvem contagens, datas e status. **Texto de produções e anotações privadas nunca aparecem** ("medir o percurso sem vigiar o aluno", direção de montagem XIV). Cada papel entra só na própria área. Páginas: Visão geral, Alunos (e ficha), Acessos, Conteúdo e uso, Atividade (auditoria) e Sistema (verificações de segurança, pendências manuais e matriz de permissões). Quem é quem: [USUARIOS_E_ACESSOS.md](USUARIOS_E_ACESSOS.md) (local, sem senhas). O papel só é alterado pelo servidor, com a chave secreta.

## 4. Quando as credenciais chegarem (passo a passo)

1. **Conta e projeto.** Criar organização/projeto Supabase **na conta da Vanessa** (titularidade dela; a Lume entra como administradora técnica). Região São Paulo.
2. **Chaves.** Em *Settings → API Keys*: copiar URL, chave *publishable* e chave *secret*. Preencher `.env.local` (modelo em `.env.example`) e as mesmas variáveis na Vercel. **Remover** `NEXT_PUBLIC_DEMO_MODE=true` do `.env.local`. A chave secret nunca vai para o Git, para chat ou para variável `NEXT_PUBLIC_*`.
3. **Banco.** Aplicar as migrações: `npx supabase link --project-ref <ref>` e `npx supabase db push` (ou colar os três arquivos de `supabase/migrations` no SQL Editor, em ordem).
4. **Auth (painel).**
   - *Providers → Email*: ligado; **desligar "Allow new users to sign up"**; mínimo de 10 caracteres; confirmação de e-mail ligada.
   - *URL Configuration*: Site URL = domínio real; Redirect URLs incluindo `<domínio>/auth/confirm`.
   - *Email Templates* (Invite user e Reset password): trocar o link por
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite` e `…&type=recovery` (a rota `/auth/confirm` troca o token por sessão e leva para `/definir-senha`).
   - *SMTP próprio* (Resend, Brevo ou o e-mail da LingShip): o envio padrão do Supabase é limitado e serve só para teste.
5. **Professora.** `npm run bootstrap:professora -- email@dela.com "Vanessa Mendes"`. Ela recebe o convite e cria a senha.
6. **Alunos reais.** Ver item 5 abaixo.
7. **Teste de ponta a ponta com 2 alunos de teste** (plano, etapa 7): cada um vê só o que é seu; a professora opera tudo.

## 5. Importação dos alunos reais

Os 17 arquivos de acompanhamento (`alunosDaLingShip`) viram cadastros, encontros, produções e observações da professora:

```bash
npm run importar:alunos -- "D:\caminho\alunosDaLingShip"
```

Saída em `supabase/seed/real/` (`seed.sql` e `relatorio.md`). **Essa pasta é ignorada pelo Git** porque este repositório é público e são dados pessoais reais (inclusive de criança). Nunca remover essa regra do `.gitignore`.

- Idempotente: rodar de novo recarrega só o que veio de importação; nada criado à mão é tocado.
- Os arquivos só têm o primeiro nome. O sobrenome, o e-mail e quem é menor de idade entram por `supabase/seed/real/overrides.json` (exemplo no cabeçalho de `scripts/importar-alunos/index.ts`) ou pela ficha do aluno.
- Para aplicar no Supabase: SQL Editor (colar `seed.sql`) ou `psql "$DATABASE_URL" -f supabase/seed/real/seed.sql`.
- As imagens dentro dos documentos (116 no total) **não** são importadas: dependem do Storage (item 6).
- Conferir com a Vanessa: rótulos de atividade que aparecem uma só vez no relatório (podem ser texto dela, não tipo de atividade) e a data com erro de digitação que o relatório aponta.

### Curadoria de um aluno (caso completo)

A importação crua (acima) cria um registro por rótulo do arquivo. A **curadoria** lê o arquivo com atenção e reorganiza: liga cada correção ao texto original, separa produções que vieram juntas, marca temas, liga livros e vídeos, sobe as fotos do caderno e registra momentos marcantes.

```bash
npm run curadoria:aplicar -- supabase/seed/real/curadoria/<aluno>.json   # sobe fotos e gera <aluno>.sql
```

- O JSON e as fotos ficam em `supabase/seed/real/curadoria/` (ignorado pelo Git). O formato está no cabeçalho de `scripts/curadoria/aplicar.mts`.
- O texto das produções entra sem nenhuma alteração. O construtor de cada aluno confere que nenhum caractere do arquivo original se perdeu.
- Substitui só o que tem `source = 'import'` daquele aluno. Se `importar:alunos` rodar de novo, rode a curadoria em seguida.
- Feita até agora: 1 aluno (piloto), publicada.

### Migrações que faltam aplicar no Supabase real

Em 25/11/2026 o banco real tinha tudo até `20261129000000_aulas_particulares` (a de cursos está aplicada, só não aparece no histórico do CLI). Faltam, nesta ordem:

1. `20261130000000_mensalidades.sql`: muda permissões (o admin passa a ler nome/status dos alunos e a agenda) e cria as tabelas de valores. Só cria e acrescenta: nenhuma linha existente é apagada.
2. `20261201000000_revisao_espacada.sql`: só cria tipos, tabelas, função e políticas novas.
3. `20261202000000_equipe_nos_dois_paineis.sql`: só troca o corpo de `is_teacher()` e `is_admin()` (professora e admin passam a valer nas duas). Sem ela, o botão de troca de painel leva a uma tela sem dados ou com erro de permissão.

Antes de aplicar: `npm run db:test` (aplica tudo em PGlite e roda os testes de RLS). Para aplicar: SQL Editor do Supabase (colar o arquivo) ou `npx supabase db push`.

## 6. O que ainda depende de algo externo

Registrado em código em `src/features/platform/pending/modules.ts`. Com dados reais ligados, essas telas mostram "Em breve" em vez de conteúdo fictício; no modo demo continuam como estavam.

| Módulo | Depende de |
| --- | --- |
| Minhas aulas (gravações) | Integração Google Meet/Drive (permissões da conta da Vanessa) e Storage |
| Conversas e Explorar | Conteúdo pedagógico da Vanessa (cursos, materiais e exercícios já estão ligados ao banco) |
| Mentoria | Modelagem das candidaturas e ciclos |
| Compras, assinatura, vendas, cupons | Pagamentos (fora do MVP) |
| Exclusão de dados pedida pelo aluno | Hoje o pedido sai por e-mail (botão em Configurações); falta o fluxo dentro da plataforma (etapa 8) |
| Entrar com Google/Apple | Configurar os provedores no Supabase (e decidir se faz sentido com conta só por convite) |
| Transcrição e resumo por IA | Etapa posterior (OpenAI), com revisão humana |

## 7. Riscos e pendências conhecidas

- **Next.js 16.4.3 com avisos de segurança** (`npm audit`, severidade moderada; faixa afetada 16.0.0–16.4.4, correção disponível na **16.4.6**, sem mudança de versão maior). Um dos avisos fala de cookie HttpOnly em rotas Edge; o `proxy` do Next 16 roda em Node, mas a atualização deve acontecer **antes de publicar**: `npm install next@16.4.6 eslint-config-next@16.4.6` e rodar lint, typecheck e build.
- **Autenticação não foi testada contra um Supabase real** (sem conta e sem Docker ligado nesta etapa): login, convite, recuperação de senha e envio de e-mail só serão exercitados na conexão. O que foi exercitado: migrações e RLS (PGlite), proxy e redirecionamentos nos três modos, build, lint e typecheck.
- **Tipos do banco escritos à mão** nos repositórios. Ao ter o projeto, gerar com `npx supabase gen types typescript` e adotar nos repositórios.
- **LGPD**: antes de abrir para alunos, publicar aviso de privacidade, registrar consentimento (inclusive de responsáveis) e definir retenção (etapa 8 do plano).
- **Escala da lista de alunos**: `student_overview` calcula contagens por aluno; ótimo para 10–20 alunos. Revisar (índices/paginação) se passar de centenas.

### Fechamento financeiro por competência

A seção **Inteligência financeira para a Vanessa** é acessada pela visão geral de Métricas. O servidor consulta `can_manage_finance()` e o banco exige a mesma autorização por RLS. A tabela de titularidade é provisionada administrativamente com o UUID de perfil confirmado e exige o papel de professora. Não se concede acesso financeiro por nome ou pelo papel de equipe.

As condições individuais em `student_plans` são versionadas por competência e ID de versão. Encerramentos acrescentam uma versão inativa. A tabela comercial guarda suas próprias versões. Os pagamentos continuam na tabela existente; alterações e estornos gravam o estado anterior em `payment_revisions`. A competência e a data efetiva do recebimento são campos distintos.

A prévia de novembro é privada e separada das tabelas operacionais. A referência nominal local está em `docs/gestao-financeira-alunos.md` (ignorada pelo Git). O gerador em `scripts/mensalidades/gerar-sql.mts` prepara somente SQL de conferência. A confirmação por cadastro usa `confirm_november`, em transação, sem substituir horários ativos nem condições existentes. O SQL legado do caderno não integra esse fluxo. Para corrigir valores use uma nova versão; para alterar um horário use a agenda existente. A revisão espaçada utiliza a migração 20261201000000.

O simulador coletivo de reajustes de 2027 e a escolha de indicadores por usuária ficam para a etapa seguinte.
