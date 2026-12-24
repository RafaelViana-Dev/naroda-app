# NaRoda-App — Especificação: Resposta Secreta

> **Documento:** `10-especificacao-resposta-secreta.md`
> **Modo:** vários celulares, em sala, 3 a 16 jogadores (`gameType: 'RESPOSTA_SECRETA'`)
> **Fonte de verdade no código:** `packages/shared/src/secret.ts` (conteúdo e pontos) e `apps/api/src/games/secret.engine.ts` (partida)

## 1. Fluxo

| Fase | O que acontece | Duração |
| :--- | :--- | :--- |
| Lobby | O anfitrião escolhe pacotes, rodadas (3, 5, 7, 10) e tempo de resposta. | — |
| `QUESTION` | Todos veem a mesma pergunta. | 4 s |
| `ANSWERING` | Cada pessoa digita uma resposta de até 60 caracteres. Avança antes se todos enviarem. | 45, 60 ou 90 s |
| `VOTING` | Respostas embaralhadas e sem autor. Um voto por pessoa, nunca na própria. | até 40 s |
| `RESULT` | Mostra autores, votos e placar. O anfitrião chama a próxima. | livre |

## 2. Pontuação
- **100 pontos** por voto recebido.
- **+100 de bônus** se todos os que votaram e podiam escolher a resposta votaram nela (mínimo de 2 votos).
- Respostas iguais (sem contar acento, maiúscula e pontuação) viram uma só, e todos os autores pontuam.
- Com menos de duas respostas diferentes não há votação.

## 3. Regras de servidor
- O estado público nunca traz autores nem respostas antes da hora. A parte de cada pessoa vai só para ela em `secret:private_state`.
- O estado traz `serverTime`, e o celular corrige o próprio relógio com ele: o contador bate em todos.
- Quando o tempo zera, o celular envia o que estava escrito; o servidor espera 1,5 s por isso.
- Quem cai ou sai não trava a rodada. Quem entra no meio joga a partir da próxima.
- Nenhuma pergunta se repete na sala até os pacotes acabarem.

## 4. Conteúdo
Cinco pacotes livres para todas as idades, com 200+ perguntas.
