# Tarefas e Treinamentos: como separar e primeiras ideias

Anotação de 25/11/2026. Ainda não é escopo fechado: serve para começar a pensar nos exercícios da plataforma.

## Dois menus, duas ideias

| Menu do aluno | Nome da tela | O que é | Quem manda | Entrega? |
|---|---|---|---|---|
| **Minhas tarefas** | Minhas tarefas | O homework: o que a Vanessa pede para o aluno fazer e entregar | A professora, para um aluno ou para todos | Sim, com prazo. Filtros: Todas, Pendentes, Concluídas, Atrasadas |
| **Praticar** | Treinamentos | Exercícios para treinar uma habilidade, no tempo do aluno | A plataforma, com a professora escolhendo o que liberar | Não precisa. O aluno pratica e vê o resultado |

Filtros de Treinamentos: Todos, Leitura, Escuta, Escrita, Quiz, Pronúncia.

Os nomes ficaram assim porque "Exercícios" servia para os dois e confundia. "Tarefa" lembra algo que alguém pediu e tem prazo. "Praticar" lembra treino livre.

## Estado hoje

- **Minhas tarefas** já funciona: usa as atividades que a professora cria em Conteúdos (que agora se chamam Tarefas no painel dela). "Atrasada" é a tarefa sem entrega com prazo vencido.
- **Praticar** está só com a tela e os filtros. Mostra "Nenhum exercício disponível no momento." porque ainda não existe onde cadastrar nem guardar treinamentos.
- No painel da professora há um aviso em Conteúdos explicando a separação.
- Rotas: `/plataforma/aluno/tarefas` e `/plataforma/aluno/praticar` (a antiga `/exercicios` deixou de existir).

## Ideias para os treinamentos (a decidir com a Vanessa)

- **Leitura**: um texto curto com perguntas de compreensão. Pode vir de um livro que o aluno está lendo.
- **Escuta**: um áudio ou vídeo curto com perguntas ou lacunas para completar.
- **Escrita**: um tema ou situação, o aluno escreve e a professora comenta depois (esse é o mais parecido com tarefa).
- **Quiz**: perguntas de múltipla escolha ou verdadeiro/falso, com correção na hora.
- **Pronúncia**: o aluno grava uma frase e ouve de novo ao lado do modelo. Correção automática só se valer o custo; no começo, a professora ouve.

## Perguntas em aberto

1. A Vanessa cria os treinamentos um a um ou existe uma biblioteca pronta que ela só libera?
2. Treinamento vale para todos os alunos ou pode ser exclusivo de um aluno, como as tarefas?
3. O resultado fica guardado no Meu percurso? Hoje o percurso só mostra o que o aluno produziu, sem nota.
4. Quiz e leitura têm correção automática. Escrita e pronúncia dependem da professora. Dá para separar esses dois grupos?
5. Revisão (cartões) e Praticar se misturam? Hoje a revisão é só de cartões criados pela professora.

## Para a professora

O painel dela já avisa que Tarefas e Treinamentos são separados. Quando houver rascunho de como cadastrar um treinamento, a ideia é a mesma de Conteúdos: nasce como rascunho e ela publica.
