React • Node.js • Supabase • Vercel \| Lançamento inicial para 20 alunos

# 1. Objetivo e contexto

Preparar a plataforma pedagógica para os primeiros usuários, garantindo funcionamento, proteção dos dados, estabilidade e uma base de código sustentável. Evitar engenharia excessiva antes de validar o produto com alunos reais.

A análise estática relatada pelo agente indica uma estrutura já organizada. Nenhum arquivo foi alterado nessa análise. Ainda não há evidências de testes de carga ou medições de desempenho em execução.

# 2. Refatoração pontual recomendada

| Ação                    | Decisão e benefício                                                               |
|-------------------------|-----------------------------------------------------------------------------------|
| StatCard                | Unificar Metric, Mini e Stat quando compatíveis; preservar variantes específicas. |
| initialsOf e datas      | Centralizar em lib/ e lib/format.ts, preservando comportamento e formatos.        |
| inputClass              | Importar diretamente de form-styles.ts.                                           |
| SearchField e DetailRow | Extrair elementos repetidos sem misturar regras de filtro específicas.            |

Manter o design system em components/ui.tsx, a organização por funcionalidade e a separação entre servidor e componentes interativos. Preservar layout, regras de negócio e contratos existentes.

Adiar: tabela genérica, divisão de arquivos apenas pelo tamanho, extração de CSV e memoização indiscriminada. Validar a refatoração com build, checagem de tipos, lint e testes existentes, quando disponíveis.

# 3. Ordem de execução

Refatoração pequena → segurança → testes funcionais → desempenho → teste básico de capacidade → monitoramento → lançamento → evolução baseada em evidências. Segurança e fluxos críticos são condições de lançamento; melhorias cosméticas não devem atrasá-lo.

# 4. Validação antes do lançamento

## Segurança e confiabilidade

Revisar autenticação, autorização no servidor, políticas RLS do Supabase, acesso a materiais e arquivos, exposição de segredos e isolamento dos dados. Testar com contas distintas de aluno e professor, incluindo tentativas de acesso indevido em ambiente autorizado.

## Testes funcionais — Playwright

- Login, recuperação de senha e navegação por perfil, quando disponíveis.

- Fluxos pedagógicos: materiais, aulas, atividades, flashcards e progresso, conforme implementados.

- Fluxos da professora/admin: gestão de alunos, agenda e cobrança, conforme implementados.

- Persistência após recarregar a página; validação de entradas; estados vazios e falhas de API.

- Confirmar que um aluno não consegue visualizar ou alterar dados de outro.

## Desempenho por camada

| Camada / ferramenta            | O que verificar                                                     |
|--------------------------------|---------------------------------------------------------------------|
| React / Lighthouse, React Scan | Carregamento, renderizações, bundle e fluidez.                      |
| Rede / Chrome DevTools         | Requisições duplicadas, tamanho das respostas e latência.           |
| Node.js / profiler e logs      | CPU, memória, operações bloqueantes e erros.                        |
| Supabase / Performance Advisor | Consultas lentas, índices, RLS e uso de conexões.                   |
| Vercel / Speed Insights        | Desempenho percebido em produção, quando houver tráfego suficiente. |

Registrar uma linha de base antes de otimizar. Repetir os mesmos cenários após mudanças. A análise estática não comprova ausência de gargalos; priorizar evidências de execução.

# 5. Capacidade e estabilidade — Grafana k6

Executar testes controlados de API com dados sintéticos e ambiente de homologação autorizado, preferencialmente semelhante à produção. Evitar testes de estresse na aplicação real e separar contas e banco de teste.

| Cenário         | Usuários virtuais | Objetivo                                        |
|-----------------|-------------------|-------------------------------------------------|
| Smoke           | 1                 | Validar respostas e regras básicas.             |
| Carga leve      | 5                 | Observar uso cotidiano.                         |
| Carga esperada  | 20                | Simular simultaneidade inicial.                 |
| Margem opcional | 50                | Avaliar folga, se ambiente e custos permitirem. |

Os números são propostas, não capacidade comprovada. Usuários cadastrados não equivalem a usuários simultâneos. Usar pausas realistas e operações representativas, incluindo leitura e escrita quando seguro.

## Métricas e critérios de aprovação

- Latência p50 e p95, taxa de erros, requisições por segundo e respostas corretas.

- Validar conteúdo das respostas, não apenas status HTTP; observar integridade dos dados.

- Monitorar CPU, memória, conexões e limites dos serviços durante o teste.

- Definir limites antes da execução. Exemplo inicial negociável: p95 abaixo de 1 s em APIs comuns, menos de 1% de falhas inesperadas e nenhuma violação de acesso ou perda de dados.

- Interromper se houver degradação relevante, risco aos dados ou consumo fora do orçamento.

## Tipos de teste para evolução futura

Stress: carga acima do esperado. Spike: aumento repentino. Soak: estabilidade prolongada. Breakpoint: identificação do limite operacional. Artillery é uma alternativa para carga com fluxos de navegador via Playwright. Adiar cenários extremos até haver demanda ou sinais de gargalo.

# 6. Lançamento e evolução

| Quando              | Ações                                                                                                                               |
|---------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| Antes do lançamento | Validar fluxos críticos e isolamento; medir desempenho inicial; teste básico de carga; configurar monitoramento.                    |
| Durante o piloto    | Acompanhar erros, latência, consumo, feedback e dificuldades dos 20 alunos.                                                         |
| Após validação      | Corrigir gargalos observados; ampliar cobertura automatizada; avaliar cache, índices, custos e escalabilidade conforme necessidade. |

Monitoramento sugerido: Sentry para exceções; Vercel Analytics para acessos; Speed Insights para experiência real; Supabase Reports para consumo e banco. Evitar registrar senhas, tokens ou dados pessoais desnecessários. Verificar limites e custos dos planos antes de ativar serviços.

# 7. Ferramentas de referência

- Playwright — github.com/microsoft/playwright

- Grafana k6 — github.com/grafana/k6

- Grafana Skills — github.com/grafana/skills (avaliar instruções para agentes)

- Artillery — github.com/artilleryio/artillery

- React Scan — github.com/aidenybai/react-scan

- Lighthouse CI — github.com/GoogleChrome/lighthouse-ci

- Sitespeed.io — github.com/sitespeedio/sitespeed.io

- PageSpeed Insights — pagespeed.web.dev

- Supabase — supabase.com/docs/guides/database/query-optimization

# 8. Registro das próximas execuções

Para cada teste, documentar data, versão do código, ambiente, cenário, métricas, evidências, resultado, problema identificado e ação recomendada. Classificar em bloqueador de lançamento, melhoria recomendada ou evolução futura.

Este documento é um plano, não uma certificação. Nenhum teste foi executado na elaboração deste material; os planos contratados e a capacidade real da infraestrutura ainda precisam ser confirmados.
