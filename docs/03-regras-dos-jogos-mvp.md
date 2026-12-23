# NaRoda-App — Regras Detalhadas dos Jogos do MVP

> **Documento:** `03-regras-dos-jogos-mvp.md`  
> **Status:** Especificação Oficial de Produto e Regras de Negócio (MVP)  
> **Escopo:** Regras globais de sala + *Quem Sou Eu?*, *Quem é o Impostor?* e *Adedonha / Stop! Multiplayer*

---

## 1. Regras Globais de Sala, Sessão e Segurança (Comuns ao Hub)

Estas regras governam todas as partidas multiplayer (e o comportamento compartilhado do app) para garantir fluidez em encontros presenciais, sem burocracia e sem travamentos.

### 1.1 Ciclo de Vida Geral da Sala Multiplayer
Toda sala multiplayer percorre três macroestados principais:
- **`LOBBY`**: O Host configura o jogo e as regras; os amigos entram via Código ou QR Code, escolhem apelido/avatar e aguardam o início.
- **`IN_GAME`**: A partida está em andamento (passando pelas subfases específicas do jogo selecionado).
- **`FINISHED`**: Exibição do pódio/resultado final da partida com duas ações exclusivas do Host:
  1. **"Jogar Novamente"**: Reinicia imediatamente o mesmo jogo mantendo os mesmos jogadores e configurações na sala.
  2. **"Trocar de Jogo"**: Retorna toda a sala para o `LOBBY` para escolher outro título do catálogo sem precisar digitar código de novo.

### 1.2 Formato do Código de Sala e QR Code
- O código tem **5 caracteres maiúsculos**, gerados a partir de um alfabeto sem ambiguidade visual:
  - **Alfabeto permitido:** `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` *(exclui propositalmente `0`, `O`, `1` e `I` para evitar erros de leitura em voz alta na roda)*.
- Todo lobby exibe lado a lado o **Código** (ex.: `RODA7`) e um **QR Code** contendo o link universal da sala (`naroda://join/RODA7` / link direto para o PWA).

### 1.3 Perfil do Jogador na Sala
- **Apelido (`nickname`):** Obrigatório, de **2 a 16 caracteres** (aplicado `trim()` automático).
- **Tratamento de nomes repetidos:** Se já existir alguém na sala com o mesmo apelido (comparação *case-insensitive*), o servidor adiciona automaticamente um sufixo numérico (ex.: `João` e `João 2`) para evitar confusão na votação e no placar.
- **Avatar/Cor + `playerId`:** Cada dispositivo gera e salva localmente um `playerId` (UUID v4). O avatar/cor e o apelido ficam persistidos no `AsyncStorage` para entrada instantânea nas próximas sessões.

### 1.4 Resiliência, Host Migration e Late Join
- **Migração Automática de Host (*Host Migration*):** Caso o Host saia voluntariamente da sala ou fique com status `DISCONNECTED` por mais de **`60 segundos`**, a liderança (`hostPlayerId`) é transferida automaticamente para o próximo jogador `CONNECTED` mais antigo na sala, com notificação na tela para o grupo. Isso impede que a sala morra se o celular do Host ficar sem bateria.
- **Entrada Tardia (*Late Join*):** Se um amigo escanear o QR Code quando a sala já estiver em `IN_GAME`, ele entra normalmente na sala no estado `WAITING_NEXT_ROUND` (modo espectador/aguardando), visualiza o placar ou status da rodada sem receber spoilers e passa a jogar automaticamente na próxima rodada ou partida.
- **Limpeza de Inatividade (TTL):** Salas sem qualquer evento ou jogador ativo por **`30 minutos`** são encerradas automaticamente da memória do servidor.

### 1.5 Regra Anti-Trapaça (Servidor Autoritativo)
- O servidor NestJS é a **única fonte de verdade** para sorteios, cronômetros, pontuação e papéis secretos.
- Informações confidenciais (quem é o impostor, palavra secreta dos demais jogadores, ou o que cada participante está digitando na Adedonha antes do *STOP!*) **nunca** são incluídas no payload público da sala — trafegam somente em eventos privados destinados ao jogador autorizado ou após o encerramento oficial da fase.

---

## 2. Jogo 1 — Quem Sou Eu? (`1 Celular` • 100% Offline)

### 2.1 Ficha Técnica
- **Dispositivos necessários:** Apenas **1 celular**.
- **Jogadores:** 2+ pessoas na roda (ideal de 3 a 15+ pessoas).
- **Conexão:** **100% Offline** (consome os baralhos cacheados no `AsyncStorage` / bundle local).
- **Comportamento de Tela:** Trava a orientação em **Paisagem (`LANDSCAPE`)** e ativa `KeepAwake` ao iniciar a rodada; retorna para **Retrato (`PORTRAIT`)** e libera a tela ao entrar no resumo final.

### 2.2 Configurações da Partida
- **Baralhos Temáticos:** Seleção de 1 ou mais baralhos combinados na mesma partida:
  - *Mix Geral*, *Cultura & Memes BR*, *Churrasco & Comidas*, *Filmes & Séries*, *Animais*, *Celebridades & Música*, *Objetos & Lugares*.
- **Tempo da Rodada:** `60s` *(padrão)*, `90s` ou `120s`.
- **Modo de Jogo:**
  - *Rodada Rápida (Padrão):* Sem precisar cadastrar nomes; passa o celular livremente na roda.
  - *Placar da Roda (Opcional):* Cadastra os nomes ou duplas para jogar `N` rodadas alternadas e somar pontos ao final.
- **Controles:**
  - *Sensor de Inclinação + Botões de Apoio (Padrão)* ou *Somente Toque na Tela* (útil se o aparelho estiver sem giroscópio confiável ou em ambiente com movimento como carro/ônibus).

### 2.3 Fluxo de Estados da Partida

```mermaid
flowchart LR
    SETUP["SETUP (Baralhos e Tempo)"] --> FOREHEAD["FOREHEAD_WAIT (Celular na Testa)"]
    FOREHEAD -->|"Vertical 75° a 105° ou Toque em Começar"| COUNTDOWN["COUNTDOWN (3, 2, 1, Valendo)"]
    COUNTDOWN --> PLAYING["PLAYING (Palavra + Cronômetro)"]
    PLAYING -->|"Inclinar Baixo / Toque Direito"| HIT["FEEDBACK_FLASH Verde (+1)"]
    PLAYING -->|"Inclinar Cima / Toque Esquerdo"| PASS["FEEDBACK_FLASH Laranja (Passou)"]
    HIT -->|"Cooldown 800ms + Zona Neutra"| PLAYING
    PASS -->|"Cooldown 800ms + Zona Neutra"| PLAYING
    PLAYING -->|"Tempo = 0s"| SUMMARY["ROUND_SUMMARY (Resumo e Ajuste Manual)"]
    SUMMARY -->|"Próxima Rodada"| FOREHEAD
```

1. **`SETUP`**: Jogador escolhe um ou mais baralhos, duração da rodada e modo.
2. **`FOREHEAD_WAIT`**: Tela exibe instrução grande *"Coloque o celular na testa virado para a roda"*. O cronômetro **não começa** até que o acelerômetro detecte o aparelho na posição vertical (`75°` a `105°` em relação ao chão) **ou** o jogador toque em *"Começar"*.
3. **`COUNTDOWN`**: Contagem regressiva visual e sonora de `3 -> 2 -> 1 -> Valendo!`, dando tempo para o jogador ajeitar o celular na testa.
4. **`PLAYING`**:
   - Palavra central em tipografia gigante e alto contraste sobre fundo neutro escuro/limpo.
   - Cronômetro visível no topo; nos **últimos `10 segundos`**, emite bipes de ritmo acelerado para aumentar a adrenalina da roda.
5. **`FEEDBACK_FLASH` (`800ms`)**:
   - **Acertou:** Inclinar o celular para **baixo** (`> 45°` para frente) -> tela pisca **Verde** (`ACERTOU! +1`), som positivo + vibração dupla (`Haptics`).
   - **Passou:** Inclinar o celular para **cima** (`> 45°` para trás) -> tela pisca **Laranja/Amarelo** (`PASSOU!`), som neutro + vibração única.
   - *(Quando em modo toque ou botões de apoio: metade direita da tela = Acertou; metade esquerda = Passou).*
6. **`ROUND_SUMMARY`**:
   - Ao chegar em `0s`, toca apito final + vibração longa e volta para `PORTRAIT`.
   - Exibe o placar da rodada e a lista completa de palavras sorteadas.
   - **Ajuste Manual na Roda:** Cada item da lista possui um botão rápido (`✅ Acertou` / `⏭️ Passou`) para corrigir na hora caso o sensor tenha marcado errado durante uma comemoração ou movimento brusco.

### 2.4 Regras Críticas de Sensor e Casos de Borda
- **Histerese Obrigatória (Anti-Pulo-Duplo):** Após disparar `ACERTOU` ou `PASSOU`, uma nova leitura de inclinação **só é aceita** depois que dois critérios forem cumpridos:
  1. Passar pelo cooldown mínimo de **`800ms`** (`FEEDBACK_FLASH`);
  2. O celular retornar à **Zona Neutra vertical** (entre `-20°` e `+20°` de inclinação em relação à testa).
  *(Isso evita pular 3 palavras seguidas quando a pessoa abaixa demais a cabeça).*
- **Não Repetição na Sessão:** O baralho selecionado é embaralhado via algoritmo *Fisher-Yates* filtrando `usedWordIds` em memória até que todas as palavras disponíveis tenham sido usadas; só então o histórico é reiniciado com aviso discreto.
- **Palavra Ativa no Estouro do Tempo:** A palavra que estava na tela quando o relógio zerou entra inicialmente como *Passou / Não acertada*, mas aparece no topo do `ROUND_SUMMARY` para poder ser marcada como acerto caso o grupo confirme que o jogador gritou no último segundo.

---

## 3. Jogo 2 — Quem é o Impostor? (`Híbrido: 1 Celular Offline` OU `Múltiplos Celulares`)

### 3.1 Ficha Técnica
- **Dispositivos necessários:** Funciona tanto com **1 único celular** (passando na roda, 100% offline) quanto em **Sala Multiplayer** (cada amigo no seu celular, em tempo real).
- **Jogadores:** Mínimo **3 jogadores**, recomendado **4 a 12**, máximo **16 jogadores**.

### 3.2 Regra Matemática de Impostores
Para manter o equilíbrio da partida, o número de impostores configurável pelo Host obedece à regra invariante `numImpostors < ceil(numPlayers / 2)` (os impostores sempre começam em minoria estrita):

| Jogadores na Partida | Impostores Permitidos | Padrão Sugerido |
| :--- | :--- | :--- |
| **3 a 5 jogadores** | `1` Impostor | `1` |
| **6 a 8 jogadores** | `1` ou `2` Impostores | `1` (ou `2` para caos) |
| **9 a 16 jogadores** | `1`, `2` ou `3` Impostores | `2` |

### 3.3 Variantes Configuráveis
1. **Modo Clássico — Às Cegas *(Padrão)*:**
   - **Cidadãos (Roda):** Recebem `Categoria` + `Palavra Secreta` (ex.: Categoria *Churrasco* -> Palavra **Picanha**).
   - **Impostor(es):** Recebem `"VOCÊ É O IMPOSTOR!"`.
   - *Configuração opcional:* **"Mostrar Categoria ao Impostor"** (ligada por padrão para ajudar o impostor a blefar em grupos menores; desligável para grupos experientes).
2. **Modo Palavra Disfarçada (*Infiltrado / Undercover*):**
   - Ninguém sabe quem é o impostor!
   - Os **Cidadãos** recebem a palavra principal do par (ex.: **Picanha**) e o **Impostor** recebe uma palavra próxima da mesma família (ex.: **Linguiça**), sem aviso de que é o infiltrado — o jogador descobre aos poucos ouvindo as dicas dos outros.

### 3.4 Fluxo de Estados da Partida

```mermaid
flowchart LR
    SETUP["SETUP / LOBBY (Jogadores, Tema, Variante)"] --> REVEAL["ROLE_REVEAL (Segure para Revelar)"]
    REVEAL -->|"Todos viram a carta"| DISCUSS["DISCUSSION (Dicas em Voz Alta + Debate)"]
    DISCUSS -->|"Host inicia ou Timer zera"| VOTE["VOTING (Voto na Roda ou Secreto)"]
    VOTE -->|"Eliminou Cidadão ou Empate"| RES_IMP["RESOLUTION (Vitória do Impostor)"]
    VOTE -->|"Eliminou Impostor (Clássico)"| GUESS["LAST_GUESS (Último Chute do Impostor)"]
    VOTE -->|"Eliminou Impostor (Disfarçado)"| RES_RODA["RESOLUTION (Vitória da Roda)"]
    GUESS -->|"Acertou a Palavra"| RES_ROUBO["RESOLUTION (Roubo do Impostor)"]
    GUESS -->|"Errou a Palavra"| RES_RODA
```

1. **`SETUP / LOBBY`**:
   - Escolha do tema/baralho, variante (*Clássico* ou *Palavra Disfarçada*), número de impostores e timer de discussão (`2 min`, `3 min`, `5 min` ou `Livre`).
   - No **Modo 1 Celular**, os nomes cadastrados ficam salvos localmente para não precisar redigitar na rodada seguinte.
2. **`ROLE_REVEAL` (Revelação Secreta com Proteção Anti-Espiada)**:
   - **Mecânica obrigatória *"Segure para Revelar"* (*Press & Hold*):** A carta sempre nasce oculta; o papel secreto só fica visível enquanto o jogador **mantém o dedo pressionado** no cartão e oculta instantaneamente ao soltar o dedo (evitando que alguém olhe de relance por cima do ombro).
   - **No Modo 1 Celular:** Antes de cada carta, exibe uma tela de bloqueio *"Passe o celular para [Nome]"*; após segurar e ver a carta, o jogador toca em *"Já vi minha carta -> Próximo"*.
   - **No Modo Multiplayer:** Cada celular recebe exclusivamente sua própria carta via evento privado do servidor e toca em *"Estou pronto"*.
3. **`DISCUSSION` (Rodada de Dicas e Debate Presencial)**:
   - O app sorteia e exibe na tela **quem começa falando** e o **sentido da roda** (ex.: *"Começa por Ana — sentido horário"*), evitando que o impostor sempre fique por último ou que ninguém saiba quem inicia.
   - Em ordem, cada jogador fala **uma dica curta** (ou uma única palavra relacionada) sem entregar a palavra secreta de graça. Depois, a roda debate livremente enquanto o cronômetro corre.
   - O Host pode tocar em **"Iniciar Votação"** a qualquer instante se o grupo já decidiu quem acusar.
4. **`VOTING` (Votação)**:
   - **Modo Multiplayer:** Todos votam secretamente no próprio celular dentro de **`45 segundos`** (não é permitido votar em si mesmo). Na tela aparece apenas quem já votou (`3/6 votaram`), mantendo o sigilo do alvo até o encerramento. Se o tempo acabar, votos pendentes contam como abstenção.
   - **Modo 1 Celular:** Padrão **Votação Expressa na Roda** — o app faz contagem *"3, 2, 1 — Apontem!"*, todos apontam o dedo presencialmente e o organizador toca no nome mais votado na tela (ou escolhe *"Empate"*). Há também uma opção configurável para *Votação Secreta Passando o Celular*.
5. **`RESOLUTION` (Desfecho, Último Chute e Pontuação)**:
   - **Modo Padrão Rápido (Tiro Único — ideal para festas):** A roda tem **uma única votação** para acertar um impostor:
     - Se houver **empate** no topo da votação ou se o mais votado for um **Cidadão inocente**, os **Impostor(es) vencem imediatamente**.
     - *(Opção configurável para grupos de 6+ jogadores: **"Eliminação Progressiva"**, na qual o eliminado apenas revela se era Cidadão ou Impostor sem mostrar a palavra secreta, e o jogo segue em novas rodadas até todos os impostores serem eliminados ou até `numImpostorsAlive >= numCitizensAlive`).*
   - **Regra do "Último Chute do Impostor" *(Exclusiva do Modo Clássico)*:**
     - Quando a roda acerta e elimina o Impostor, **antes** de revelar a Palavra Secreta na tela, o Impostor tem direito a **1 único palpite em voz alta** dizendo qual ele acha que era a palavra da roda (baseado nas dicas que ouviu).
     - O Host confirma na tela: **`Acertou a palavra`** (vitória de virada/roubo do Impostor!) ou **`Errou`** (vitória confirmada da Roda).

### 3.5 Tabela de Pontuação
| Desfecho da Rodada | Pontos para Cidadãos | Pontos para Impostor(es) |
| :--- | :--- | :--- |
| **Vitória da Roda** *(Impostor descoberto e errou o chute / Modo Disfarçado)* | **`+2 pts`** cada | `0 pts` |
| **Vitória do Impostor** *(Inocente eliminado ou empate)* | `0 pts` | **`+3 pts`** cada |
| **Roubo do Impostor** *(Descoberto na votação, mas acertou a palavra no Último Chute)* | **`+1 pt`** apenas para quem votou no Impostor | **`+2 pts`** para o Impostor |

---

## 4. Jogo 3 — Adedonha / Stop! Multiplayer (`Múltiplos Celulares` • Tempo Real)

### 4.1 Ficha Técnica
- **Dispositivos necessários:** **1 celular por jogador** (conectados na mesma sala).
- **Jogadores:** Mínimo **2 jogadores**, ideal de **3 a 12**, máximo **16 jogadores**.
- **Arbitragem:** Servidor autoritativo NestJS + Socket.IO garantindo que todos comecem juntos, travem no mesmo milissegundo e tenham respostas validadas com justiça.

### 4.2 Configurações pelo Host (`LOBBY`)
- **Categorias (`4` a `10` por partida):**
  - Seleção rápida a partir de um catálogo com +40 categorias populares no Brasil (ex.: *Nome, Animal, Comida, CEP / Lugar, Objeto, Profissão, Cor, Filme ou Série, Banda/Cantor, Marca, Parte do Corpo, Minha Sogra É...*).
  - **Categorias Personalizadas:** O Host pode digitar até 3 categorias exclusivas daquela roda (ex.: *"Coisa de Churrasco"*, *"Desculpa de Atraso"*).
- **Conjunto de Letras:**
  - *Alfabeto Clássico BR (Padrão):* Exclui letras raras em português (`K`, `W`, `Y`, `X`, `Z`, `Q`), mantendo **20 letras jogáveis**.
  - *Alfabeto Completo (Hardcore):* Todas as 26 letras (`A` a `Z`).
  - Letras sorteadas **não se repetem** dentro da mesma partida.
- **Quantidade de Rodadas:** `3`, `5` *(padrão)*, `7` ou `10`.
- **Tempo Limite Teto da Rodada:** `120s` *(padrão)*, `180s` ou `Sem limite (só termina no STOP!)`.

### 4.3 Fluxo de Estados da Partida

```mermaid
flowchart LR
    ROULETTE["LETTER_ROULETTE (Sorteio 4s)"] --> TYPING["TYPING (Digitação Simultânea)"]
    TYPING -->|"1º STOP válido ou Timer = 0s"| FREEZE["STOP_FREEZING (Trava e Coleta até 2.5s)"]
    FREEZE --> REVIEW["REVIEW_AND_VOTING (Validação por Categoria)"]
    REVIEW -->|"Host avança última categoria"| SCORE["ROUND_SCOREBOARD (Placar da Rodada)"]
    SCORE -->|"Próxima rodada"| ROULETTE
    SCORE -->|"Fim da última rodada"| FINAL["FINISHED (Pódio Final)"]
```

1. **`LETTER_ROULETTE` (`4 segundos`)**:
   - Servidor sorteia uma letra inédita e envia junto ao timestamp de início para sincronizar a animação da roleta em todos os aparelhos.
2. **`TYPING` (Digitação Simultânea)**:
   - Todos os campos de categorias aparecem em lista limpa, com botão **`Próximo`** do teclado pulando direto para a categoria abaixo sem fechar o teclado.
   - **Feedback visual instantâneo:** Se a palavra digitada não começar com a letra da rodada, a borda do campo fica em destaque âmbar como alerta visual para o próprio jogador.
   - **Condição obrigatória para liberar o botão `STOP!`:** O jogador precisa preencher **todas** as categorias ativas respeitando o filtro anti-spam (validado no app e revalidado no servidor):
     - Pelo menos **2 letras alfabéticas**;
     - Começar com a letra sorteada (normalizando acentos: `Águia` ou `Égua` contam como `A` e `E`);
     - Bloquear preenchimento artificial repetindo caracteres (ex.: `"aaa"`, `"bbbb"`, `"abab"` não liberam o botão *STOP!*).
3. **`STOP_FREEZING` (Arbitragem Atômica e Coleta Justa)**:
   - Quando o primeiro jogador aperta **STOP!**, o cliente emite `adedonha:call_stop`.
   - O servidor verifica se a fase ainda é `TYPING` e realiza um **lock atômico** em memória: apenas o primeiro pedido vence; cliques concorrentes recebidos milissegundos depois são descartados.
   - O servidor transmite imediatamente `adedonha:stopped` (com `stoppedBy`) para toda a sala.
   - Todos os celulares **bloqueiam os campos instantaneamente**, vibram, exibem o banner *"FULANO PEDIU STOP!"* e disparam automaticamente `adedonha:submit_answers` com o texto exato que estava em cada campo naquele milissegundo.
   - O servidor aguarda no máximo **`2.5 segundos`** para coletar os snapshots de quem está com 4G lento; quem não responder dentro dessa janela entra com o último rascunho/vazio, evitando que um único celular trave a mesa inteira. *(Se a rodada terminar por estouro do timer teto, o mesmo congelamento e coleta automática acontecem sem `stoppedBy`).*
4. **`REVIEW_AND_VOTING` (Validação Democrática Rápida na Roda)**:
   - A conferência acontece **uma categoria por vez** na tela de todos os celulares para manter a resenha e as risadas sincronizadas.
   - **Pré-validação automática pelo servidor:**
     - Campos vazios, com menos de 2 letras ou começando com a letra errada já entram marcados como **`Inválida (0 pts)`**.
     - Respostas normalizadas idênticas (`trim` + *lowercase* + remoção de acentos + espaços duplos reduzidos, ex.: `"SÃO PAULO"` e `"sao paulo"`) já são agrupadas e sinalizadas automaticamente como **Repetidas**.
   - **Regra de UX *"Válida por Padrão + Contestação com 1 Toque (👎)"*:**
     - Para evitar que todo mundo tenha de clicar "Aprovar" em 40 palavras por rodada, toda resposta com a letra certa começa **Válida (✅)**.
     - Se alguém escreveu algo absurdo ou fora da categoria (ex.: `"Armário"` para *Animal*), os outros jogadores tocam em **`👎 Anular`** ao lado da resposta.
     - **Quórum de Anulação:** Quando uma resposta recebe **`>= 50%` de votos `👎`** considerando apenas os **demais jogadores `CONNECTED`** na sala *(o autor da própria resposta não vota nela)*, ela muda ao vivo para **`Anulada (0 pts)`**. Se houver desistência do voto, basta tocar novamente antes de avançar.
     - *(Caso especial — partida de exatamente 2 jogadores: o único oponente equivale a 100% dos demais, portanto para evitar abuso em 1v1, a contestação em partidas de 2 jogadores marca a resposta como "Em Disputa" para decisão verbal rápida confirmada pelo Host).*
   - Quando a roda termina de rir e conferir a categoria, o Host toca em **`Próxima Categoria`** (ou **`Ver Placar`** na última).
5. **`ROUND_SCOREBOARD` & `FINISHED`**:
   - **Pontuação Oficial por Categoria:**
     - **Resposta Válida e Única** naquela categoria: **`10 pontos`**
     - **Resposta Válida e Repetida** (2 ou mais jogadores escreveram a mesma resposta normalizada): **`5 pontos`** para cada um
     - **Vazia, Letra Errada, Spam ou Anulada pela Roda:** **`0 pontos`**
   - Exibe pontuação da rodada + ranking acumulado da partida; na última rodada, apresenta o **Pódio Final (1º, 2º, 3º)** com opção de *"Jogar Novamente"* ou *"Trocar de Jogo"*.

---

## 5. Matriz de Casos de Borda e Resiliência em Tempo Real

| Cenário / Caso de Borda | Comportamento Oficial Esperado |
| :--- | :--- |
| **Jogador minimiza o app ou o celular bloqueia no meio do jogo** | Ao voltar, o app reconecta via Socket.IO enviando `playerId` + `roomCode`. O servidor restaura o assento, o papel secreto (no *Impostor*) ou o estado da revisão/placar (na *Adedonha*) sem perda de pontos. |
| **Jogador perde a internet de vez durante uma votação** | O quórum de votação (tanto no *Impostor* quanto na contestação da *Adedonha*) é calculado exclusivamente sobre jogadores com status `CONNECTED`. Ninguém trava a sala por ter ido embora. |
| **O único Impostor cai da rede e não volta em `60s`** | Se o jogador desconectado era o único Impostor e não retornar após `60s`, o servidor encerra a rodada de forma graciosa avisando a sala (*"O Impostor saiu da roda — iniciando nova rodada"*), sem revelar o papel até o cancelamento e permitindo sorteio imediato. |
| **Dois jogadores apertam `STOP!` no mesmo segundo** | Como o processamento de eventos em memória no Node.js ocorre em loop único, o servidor executa um lock atômico na mudança de fase `TYPING -> STOP_FREEZING`: apenas o primeiro evento recebido dispara `adedonha:stopped`, e o segundo é ignorado silenciosamente. |
| **Acentos e variações de digitação na Adedonha (`"Água"` vs `"agua"`, `"Feijão"` vs `"feijao"`)** | A comparação usa normalização Unicode (`NFD`) removendo diacríticos, convertendo para minúsculas e removendo espaços extras nas pontas/meio. Assim `"Água"` vale para a letra `A` e empata corretamente com `"agua"` (`5 pts` cada). |
| **Host sai do Lobby ou fica sem bateria no meio da partida** | Após saída explícita ou `60s` de desconexão, a liderança migra automaticamente para o jogador conectado mais antigo na sala (*Host Migration*). |
