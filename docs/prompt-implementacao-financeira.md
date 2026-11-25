# Prompt — Implementação da Inteligência financeira para a Vanessa

Trabalhe no repositório atual do LingShip. Leia os documentos de contexto existentes e o arquivo `gestao-financeira-alunos.md` que acompanha este prompt. Ele contém a operação real de novembro de 2026, tabela comercial, horários, condições individuais, pendências de conferência e propostas para 2027. Mantenha essa referência em local interno adequado à organização do repositório, sem expor dados de alunos em arquivos públicos ou versionados indevidamente.

## Objetivo

Aplicar a [diretriz permanente dos painéis](../AGENTS.md). Neste documento, “professora autorizada” identifica quem pode acessar os dados. Todas as telas e métricas monetárias ficam na Administração, inclusive quando acessadas pela Vanessa.

Digitalizar a operação financeira da Vanessa aproveitando a área administrativa, o banco de dados, os alunos e a agenda que já existem. Dentro do painel **Métricas**, criar ou adequar uma seção com o título exato **Inteligência financeira para a Vanessa**. Não criar novo item principal de navegação nem duplicar funcionalidades existentes. A experiência deve ser personalizada para a professora, consistente com a identidade visual e UX atuais, responsiva e simples de operar.

## 1. Diagnóstico antes de alterar

Inspecione arquitetura, schema, migrations, relacionamentos, autenticação/autorização, cadastros dos alunos, agenda, encontros, pagamentos (se existentes), componentes e painel de Métricas. Identifique o que pode ser reaproveitado, lacunas, fontes de verdade e riscos. Apresente um plano breve e execute as etapas seguras nesta mesma tarefa. Não invente stack, nomes de tabelas ou rotas: siga as convenções reais do projeto. Não refatore áreas sem necessidade.

## 2. Estrutura de dados e histórico

Modele apenas o que estiver faltando para suportar tabela comercial configurável (mensal, semestral, anual e futuras), condições individuais, frequência e horários, valores, descontos, vigências, histórico e cenários de reajuste. Separe valores previstos de recebimentos efetivos. Use tipos monetários precisos, validação e integridade referencial. Edições de plano não devem modificar retroativamente valores individuais ou registros históricos. Preserve dados desconhecidos como pendentes. Reutilize agenda, cadastro e registros financeiros já existentes. Não transforme os números do documento em constantes da UI.

## 3. Vinculação e importação dos dados reais

Prepare uma importação conciliável e idempotente: mapear cada nome de referência a um ID existente, mostrar correspondências, divergências e campos a alterar, evitar duplicatas, preservar dados não relacionados. Faça backup ou confirme mecanismo de recuperação antes de qualquer gravação relevante. Use transação e procedimento de reversão quando aplicável. Não executar alterações destrutivas, sobrescrever conflitos ou criar alunos por inferência. Se houver dados em produção, não executar migração/importação diretamente sem autorização explícita; deixar procedimento de aplicação e prévia prontos. Em ambiente autorizado de desenvolvimento, importar somente campos confirmados e correspondências inequívocas; documentar pendências. Conferir especialmente João, grafias, horários conflitantes e a diferença entre R$ 5.272 anotados e R$ 5.592 transcritos. Não inventar datas de pagamentos, contratos ou aulas realizadas; não inferir modalidade contratual pelo preço.

## 4. Interface dentro de Métricas

Organize a seção em uma experiência coerente, sem replicar telas ou componentes: visão financeira do período; gestão por aluno; planos e preços; histórico; planejamento de reajustes; personalização. Reutilize os componentes e controles de edição existentes. Se já houver tela adequada de cadastro, vincule a ação a ela em vez de criar outro cadastro.

Exiba indicadores calculados a partir do banco: receita prevista e recebida, pendências quando verificáveis, alunos ativos, carga horária prevista e realizada, média por hora e distribuição de valores, com filtros de período e cobertura dos dados. Diferencie valores desconhecidos de zero. Apresente estados de carregamento, erro e ausência de dados. Evite excesso de cards, gráficos e informações que não auxiliem uma decisão.

Vanessa deve conseguir inserir, editar, remover/desativar planos e condições, configurar valores individuais, descontos, frequência, vigência e indicadores, sem depender de alteração de código. Preserve histórico e vínculos; use exclusão lógica quando a remoção física comprometer histórico. Não invente regras comerciais obrigatórias que não foram definidas.

## 5. Planejamento 2027

Permita simulações individuais e coletivas, valores atuais versus propostos, diferença em reais e percentual, impacto mensal, data de vigência e rascunhos. A hipótese R$ 100/aula (1x semanal) e R$ 80/aula (2x semanal) é apenas um cenário editável, não preço oficial. Nenhum reajuste deve ser aplicado, publicado ou agendado automaticamente. Aplicar condição futura apenas por ação explícita de Vanessa, preservando o histórico. Não criar automação de cobrança ou comunicação ao aluno.

## 6. Segurança e privacidade

A seção, consultas e operações financeiras são exclusivas da professora autorizada. Garanta autorização no servidor e na camada de dados conforme a arquitetura existente, não apenas ocultação de elementos na interface. Alunos não recebem dados financeiros, nem via API, payload, cache, exportações ou navegação direta. Não colocar informações reais em logs, fixtures públicas, bundles de frontend ou commits indevidos. Não alterar a experiência do aluno nesta fase.

## 7. Validação e entrega

Validar os cálculos com os números de referência, a idempotência da importação, histórico e vigências, permissões de professora/aluno, cenários sem dados, edição e reversão, agenda existente e regressões. Use as verificações e testes existentes conforme necessário; não introduza infraestrutura de testes desnecessária. Executar build e verificações disponíveis. Registrar os resultados reais, sem alegar validação não executada.

Ao finalizar, informe de forma objetiva: diagnóstico, arquivos alterados, mudanças no banco, registros efetivamente importados (ou importação preparada), divergências não resolvidas, como Vanessa personaliza a operação, validações realizadas e passos necessários para ativação segura. Preserve a documentação de contexto para agentes futuros e atualize-a com decisões confirmadas, não com suposições. Não subir alterações para remoto nem executar alterações de produção sem autorização.
