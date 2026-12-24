# NaRoda-App — Contratos Socket.IO e API REST

> **Documento:** `04-contratos-socket-e-api.md`  
> **Status:** Especificação Oficial de Comunicação Cliente ↔ Servidor  
> **Fonte de Verdade no Código:** `packages/shared/src/schemas.ts` e `packages/shared/src/types.ts`

---

## 1. Padrão de Comunicação

- **API REST:** Prefixo global `/api` (mesmo host e porta do servidor Socket.IO, padrão `http://localhost:3333`).
- **Tempo Real (Socket.IO):** Conectado na raiz da mesma origem, com CORS liberado para app mobile e PWA Web.
- **Handshake de Identificação:** O cliente envia no momento da conexão:
  ```ts
  io(API_URL, {
    auth: { playerId: '<uuid-v4-local>' },
    transports: ['websocket', 'polling'],
  });
  ```
- **Envelope Universal de Acknowledgement (Ack):** Todo evento Socket.IO acionado pelo cliente responde com:
  ```ts
  export type AckResponse<T = null> =
    | { ok: true; data: T }
    | { ok: false; error: { code: NarodaErrorCode; message: string } };
  ```

### 1.1 Tabela de Códigos de Erro (`NarodaErrorCode`)

| Código | Significado | Quando ocorre |
| :--- | :--- | :--- |
| `VALIDATION_ERROR` | Payload inválido | Falha na validação Zod (apelido curto, código malformado, campos fora do limite). |
| `ROOM_NOT_FOUND` | Sala inexistente | Código digitado/escaneado não existe na memória ativa. |
| `ROOM_CLOSED` | Sala encerrada | Sala atingiu TTL de 30 min ou foi encerrada pelo sistema. |
| `ROOM_FULL` | Sala lotada | Limite máximo de 16 jogadores atingido. |
| `NOT_HOST` | Sem permissão | Jogador que não é `hostPlayerId` tentou alterar regras, expulsar ou iniciar partida. |
| `INVALID_PHASE` | Ação fora de hora | Evento enviado em uma fase incompatível (ex.: `adedonha:call_stop` fora de `TYPING`). |
| `MIN_PLAYERS_NOT_MET` | Jogadores insuficientes | Tentativa de iniciar *Adedonha* com `< 2` ou *Impostor* com `< 3` jogadores conectados. |
| `STOP_INVALID_ANSWERS` | STOP recusado | Alguma categoria está vazia, menor que 2 letras, letra errada ou detectada como spam. |
| `SELF_VOTE_FORBIDDEN` | Autovoto proibido | Tentativa de votar em si mesmo no *Quem é o Impostor?*. |
| `ALREADY_VOTED` | Voto duplicado | Jogador já registrou voto na votação secreta atual. |
| `UNAUTHORIZED` | Jogador ausente da sala | `playerId` não pertence à sala ou ainda está em `WAITING_NEXT_ROUND`. |

---

## 2. Endpoints REST

| Método e Rota | Uso | Resposta `200 OK` |
| :--- | :--- | :--- |
| `GET /api/health` | **Warm-up Ping silencioso** na abertura do app (acorda o Render Free em background) e monitoramento. | `{ status: 'ok', dbConnected: boolean, timestamp: string, uptimeSeconds: number }` |
| `GET /api/catalog/version` | Checagem leve para saber se o cache offline precisa ser atualizado. | `{ contentVersion: string }` |
| `GET /api/catalog/bootstrap` | Baixa todo o catálogo PT-BR (baralhos *Quem Sou Eu?*, pares *Impostor* e categorias *Adedonha*). | `CatalogBootstrapResponse` |
| `GET /api/rooms/:code/preview` | Prévia pública ao ler QR Code ou digitar código antes de confirmar entrada. | `{ exists: boolean, code?: string, gameType?: GameType, status?: RoomLifecycleStatus, playerCount?: number, maxPlayers?: number, hostNickname?: string }` |

---

## 3. Eventos Socket.IO — Globais de Sala

### 3.1 Cliente -> Servidor

| Evento | Payload (Zod) | Ack `data` | Regra |
| :--- | :--- | :--- | :--- |
| `room:create` | `{ playerId, nickname, avatar, gameType? }` | `{ room: RoomPublicState }` | Cria sala de 5 caracteres sem ambiguidade, define criador como Host e coloca o socket na sala. |
| `room:join` | `{ roomCode, playerId, nickname, avatar }` | `{ room: RoomPublicState, privateRole?: ImpostorPrivateRole \| null }` | Deduplica apelido (`João` -> `João 2`). Se já está `IN_GAME`, marca como `WAITING_NEXT_ROUND` (*Late Join*). |
| `room:reconnect` | `{ roomCode, playerId }` | `{ room: RoomPublicState, privateRole?: ImpostorPrivateRole \| null }` | Restaura o assento após queda de rede/bloqueio de tela, cancela timer de migração/cancelamento e reenvia papel privado se aplicável. |
| `room:leave` | `{ roomCode, playerId }` | `null` | Saída voluntária; se era Host, executa *Host Migration* imediata. |
| `room:update_settings` | `{ roomCode, gameType?, impostorSettings?, adedonhaSettings? }` | `{ room: RoomPublicState }` | Apenas Host e somente em `LOBBY`. |
| `room:kick_player` | `{ roomCode, targetPlayerId }` | `null` | Apenas Host; desconecta jogador fantasma e notifica o alvo com `room:closed` (`reason: 'KICKED'`). |
| `room:start_game` | `{ roomCode }` | `{ room: RoomPublicState }` | Apenas Host; valida mínimo de jogadores conectados e promove espectadores `WAITING_NEXT_ROUND`. |
| `room:play_again` | `{ roomCode }` | `{ room: RoomPublicState }` | Apenas Host em `FINISHED`; reinicia o mesmo jogo mantendo sala e placar ou novo ciclo conforme jogo. |
| `room:back_to_lobby` | `{ roomCode }` | `{ room: RoomPublicState }` | Apenas Host; retorna todos ao `LOBBY` para trocar de jogo. |

### 3.2 Servidor -> Cliente

| Evento | Escopo | Payload |
| :--- | :--- | :--- |
| `room:state_updated` | Broadcast da sala | `RoomPublicState` (nunca contém dados secretos!). |
| `room:host_migrated` | Broadcast da sala | `{ previousHostPlayerId, newHostPlayerId, newHostNickname }` |
| `room:closed` | Sala ou socket expulso | `{ roomCode, reason: 'EXPIRED' \| 'EMPTY' \| 'KICKED' \| 'CANCELLED' , message }` |

---

## 4. Eventos Socket.IO — Quem é o Impostor? (Multiplayer)

> **Segurança Anti-Trapaça:** O `RoomPublicState.impostor` **nunca** inclui `impostorIds` nem `secretWord` enquanto a rodada não chegar em `RESOLUTION`.

### 4.1 Servidor -> Cliente *(Exclusivamente Privado por Socket)*
- **`impostor:role_assigned`**:
  ```ts
  {
    roomCode: string;
    roundNumber: number;
    variant: 'CLASSIC' | 'UNDERCOVER';
    role: 'CITIZEN' | 'IMPOSTOR';
    category?: string;    // Sempre enviado para cidadãos; para impostor apenas se showCategoryToImpostor = true
    secretWord?: string;  // No modo CLASSIC, omitido para impostor; no UNDERCOVER, contém a palavra disfarçada
  }
  ```

### 4.2 Cliente -> Servidor
| Evento | Payload | Regra |
| :--- | :--- | :--- |
| `impostor:confirm_role` | `{ roomCode }` | Jogador confirmou *"Estou pronto"* após segurar e ver sua carta. Quando todos os ativos confirmam, muda para `DISCUSSION`. |
| `impostor:start_voting` | `{ roomCode }` | Apenas Host durante `DISCUSSION` (ou automático ao zerar timer). |
| `impostor:cast_vote` | `{ roomCode, targetPlayerId }` | Voto secreto; proíbe autovoto e voto duplicado. Atualiza apenas `votedPlayerIds` no estado público. |
| `impostor:submit_last_guess` | `{ roomCode, guessedCorrectly: boolean }` | Apenas Host durante `LAST_GUESS` (exclusivo do modo Clássico após eliminar um impostor). |

---

## 5. Eventos Socket.IO — Adedonha / Stop! (Multiplayer)

### 5.1 Cliente -> Servidor
| Evento | Payload | Regra |
| :--- | :--- | :--- |
| `adedonha:call_stop` | `{ roomCode, answers: Record<string, string> }` | Revalida todas as categorias com `isValidAdedonhaAnswer`. Lock atômico em memória: apenas o primeiro `STOP!` válido vence e congela a rodada. |
| `adedonha:submit_answers` | `{ roomCode, answers: Record<string, string> }` | Envio automático disparado pelos clientes ao receber `adedonha:stopped`. O servidor coleta por até `2.5s` (ou fecha na hora se todos `CONNECTED` enviarem). |
| `adedonha:toggle_reject` | `{ roomCode, categoryId, normalizedAnswer }` | Alterna contestação (`Contestar` / `Contestada`) na categoria ativa. Cada desaprovação reduz `2` pontos da palavra (piso mínimo `0`). |
| `adedonha:resolve_dispute` | `{ roomCode, categoryId, normalizedAnswer, rejected: boolean }` | Apenas Host em partidas de 2 jogadores (1v1) quando a resposta fica `inDispute`. |
| `adedonha:next_category` | `{ roomCode }` | Qualquer jogador ativo durante `REVIEW_AND_VOTING`; registra confirmação em `readyNextCategoryPlayerIds` e avança automaticamente assim que todos os jogadores ativos conectados apertarem **Avançar**. |
| `adedonha:next_round` | `{ roomCode }` | Apenas Host durante `ROUND_SCOREBOARD`; inicia próxima rodada (`LETTER_ROULETTE`). |

### 5.2 Servidor -> Cliente
- **`adedonha:stopped`**: `{ roomCode, stoppedByPlayerId: string | null, stoppedByNickname: string | null, reason: 'PLAYER_STOP' | 'TIMER_EXPIRED', collectDeadlineMs: number }`

---

## 5.3 Eventos Socket.IO — Resposta Secreta (Multiplayer)

| Direção | Evento | Payload | Regra |
| :--- | :--- | :--- | :--- |
| Cliente -> Servidor | `secret:submit_answer` | `{ roomCode, answer }` | Só em `ANSWERING`; máximo de 60 caracteres. Abre a votação quando todos os conectados enviam. |
| Cliente -> Servidor | `secret:cast_vote` | `{ roomCode, optionId }` | Só em `VOTING`; um voto por pessoa e nunca na própria resposta. |
| Cliente -> Servidor | `secret:next_round` | `{ roomCode }` | Apenas Host em `RESULT`. |
| Servidor -> Cliente (privado) | `secret:private_state` | `SecretPrivateState` | Própria resposta, opção bloqueada e voto. Reenviado na reconexão. |

---

## 6. Fluxo de Sequência — Reconexão, Papel Privado e STOP! Atômico

```mermaid
sequenceDiagram
    participant C1 as Celular 1 (Host)
    participant C2 as Celular 2
    participant API as Backend NestJS + Socket.IO

    C1->>API: room:create (playerId, nickname)
    API-->>C1: Ack OK + room:state_updated (RODA7)
    C2->>API: room:join (RODA7, playerId, nickname)
    API-->>C1: room:state_updated (2 jogadores)
    API-->>C2: Ack OK + room:state_updated

    Note over C1,API: Exemplo 1 — Quem é o Impostor (Papel Privado)
    C1->>API: room:start_game (RODA7)
    API-->>C1: impostor:role_assigned (CITIZEN + Picanha)
    API-->>C2: impostor:role_assigned (IMPOSTOR sem palavra)
    API-->>C1: room:state_updated (sem vazar impostorIds)
    API-->>C2: room:state_updated (sem vazar impostorIds)

    Note over C1,API: Exemplo 2 — Adedonha (Lock Atômico do STOP)
    C1->>API: adedonha:call_stop (answers)
    C2->>API: adedonha:call_stop (answers, 12ms depois)
    API-->>C1: adedonha:stopped (stoppedBy = C1)
    API-->>C2: adedonha:stopped (stoppedBy = C1)
    C2-->>API: adedonha:submit_answers (snapshot imediato)
    Note right of API: Janela máxima 2.5s ou todos enviados
    API-->>C1: room:state_updated (REVIEW_AND_VOTING)
    API-->>C2: room:state_updated (REVIEW_AND_VOTING)
```
