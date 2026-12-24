# NaRoda-App — Especificação do Jogo: Sintonia

> **Documento:** `08-especificacao-sintonia.md`  
> **Status:** Especificação Oficial (Pronto para Revisão / Implementação)  
> **Escopo:** Modo **1 Celular (100% Offline)** com suporte a **Cooperativo** e **2 Times** *(arquitetura preparada para futuro modo Multiplayer)*  
> **Referência de Mercado:** *Wavelength* (termômetro de opiniões em espectro contínuo)

---

## 1. Ficha Técnica

- **Nome no Catálogo:** **Sintonia**
- **Cor Temática:** `#C26CA5` (`COLORS.gameSintonia` — magenta/uva lápis de cor)
- **Dispositivos Necessários:** Apenas **1 celular** (passado na roda).
- **Jogadores:** `2+` pessoas (ideal de `4` a `12` pessoas).
- **Conexão:** **100% Offline** (catálogo de espectros embutido em `@naroda/shared`, sem dependência de servidor).
- **Orientação de Tela:** **Retrato (`PORTRAIT`)**, com o mostrador semicircular ocupando destaque central para facilitar a visualização coletiva na roda.
- **Identidade Visual:** Estética *Sketchbook* (papel creme, traço carvão quente `#24201D`, arco colorido de lápis de cor, ponteiro vermelho e plaquinhas dos extremos — alinhado ao `SintoniaCardArt` da tela inicial).

---

## 2. Conceito e Objetivo

A cada rodada, o app sorteia um **espectro com dois conceitos opostos** (ex.: *Cafona ↔ Chique*, *Frio ↔ Quente*, *Red Flag ↔ Green Flag*) e define secretamente uma **posição alvo** no arco semicircular.

1. Um jogador da vez — o **Guia** — vê em segredo onde está o alvo no mostrador.
2. Com o alvo oculto novamente, o Guia dá **uma única dica** (palavra, pessoa, objeto ou situação) que represente exatamente aquele ponto do espectro.
3. O restante da roda (ou do time) debate em voz alta para entrar na mesma "sintonia" do Guia e posiciona o **ponteiro** no arco.
4. O escudo do mostrador se abre revelando o alvo real e concedendo pontos conforme a precisão do palpite.

---

## 3. Modos de Jogo e Configurações (`SETUP`)

Na tela inicial do Sintonia, o grupo configura a partida em menos de 10 segundos:

### 3.1 Modos de Pontuação
1. **Cooperativo (Roda Unida) — Padrão**
   - Todo o grupo joga junto em busca da maior pontuação acumulada.
   - **Duração:** `5`, `7` *(padrão)* ou `10` rodadas.
   - **Carta Bônus:** Sempre que o grupo crava **Na Mosca (`4 pts`)**, ganha **+1 rodada bônus** (opcional, ativada por padrão, até no máximo 3 bônus por partida) para tentar bater o recorde.
   - **Classificação Final de Sintonia:** Ao final, o app calcula a média de pontos por rodada e exibe um título divertido para a roda:
     - `0% – 25%`: *Sem Sinal (Modo Avião)*
     - `26% – 50%`: *Chiando no Rádio AM*
     - `51% – 70%`: *Sintonia Boa!*
     - `71% – 89%`: *Mesma Frequência!*
     - `90% – 100%`: *Telepatia Pura!*

2. **2 Times (Time A vs. Time B)**
   - Dois times se alternam a cada rodada (nomes editáveis, padrão: **Time Coral** vs. **Time Azul**).
   - **Meta de Pontos:** `10 pts` *(padrão)*, `15 pts` ou `20 pts`.
   - **Palpite Adversário / Roubo (Opcional — ativado por padrão):**
     - Depois que o time da vez trava o ponteiro (e antes de abrir o escudo), o time adversário escolhe rapidamente se acha que o alvo real está para a **Esquerda** ou para a **Direita** do ponteiro.
     - Se o time adversário acertar o lado, ganha **`+1 pt`**.
     - *Exceção de justiça:* Se o time da vez cravar **Na Mosca (`4 pts`)**, o adversário **não** ganha o ponto de roubo.
   - **Critério de Vitória:** Vence o primeiro time que atingir ou ultrapassar a meta de pontos. Para manter justiça, se o Time A atingir a meta primeiro, o Time B ainda tem direito à sua última rodada (mesmo número de turnos); em caso de empate, joga-se uma rodada de desempate (*Morte Súbita*).

### 3.2 Pacotes de Espectros (100% PT-BR)
O grupo pode selecionar **1 ou mais pacotes** combinados:
- **Clássicos & Cotidiano** *(ativado por padrão)* — ex.: *Cafona ↔ Chique*, *Frio ↔ Quente*, *Barato ↔ Caro*, *Inútil ↔ Indispensável*, *Silencioso ↔ Barulhento*.
- **Churrasco & Rolê BR** *(ativado por padrão)* — ex.: *Pão-Duro ↔ Patrão*, *Rolê Tranquilo ↔ Rolê Caótico*, *Raiz ↔ Gourmet*, *Coisa de Jovem ↔ Coisa de Tiozão*.
- **Cultura Pop & Opinião** — ex.: *Subestimado ↔ Superestimado*, *Herói ↔ Vilão*, *Obra-Prima ↔ Bomba*, *Fácil de Fazer ↔ Impossível*.
- **Sem Filtro (+18 / Polêmico)** *(desativado por padrão)* — ex.: *Green Flag ↔ Red Flag*, *Contaria pra Mãe ↔ Levaria pro Túmulo*, *Dá pra Perdoar ↔ Imperdoável*.

> **Catálogo inicial mínimo:** `60+` pares de espectros curados em PT-BR, embaralhados com `fisherYatesShuffle` sem repetição durante a mesma partida.

---

## 4. Mecânica do Mostrador (Arco e Pontuação)

### 4.1 Escala Contínua (`0` a `100`)
- O mostrador é um arco semicircular de `180°`, mapeado em uma escala numérica interna de **`0`** (extremo esquerdo) até **`100`** (extremo direito), sendo **`50`** o centro exato.
- O alvo secreto (`target`) é sorteado aleatoriamente no intervalo **`[8, 92]`** para evitar que o centro fique colado na parede e garantir boa jogabilidade nas faixas laterais.

### 4.2 Zonas de Pontuação (Faixas Concêntricas)
A pontuação é calculada pela distância absoluta `diff = |guess - target|`:

| Zona | Distância (`diff`) | Pontos | Cor no Arco | Feedback |
| :--- | :---: | :---: | :--- | :--- |
| **Na Mosca!** | `0` a `4` | **4 pts** | Dourado (`#F4B949`) | Vibração celebratória + destaque máximo |
| **Muito Perto!** | `5` a `11` | **3 pts** | Coral (`#EE6C52`) | Vibração positiva dupla |
| **Raspando!** | `12` a `18` | **2 pts** | Azul Céu (`#65AED8`) | Vibração positiva simples |
| **Fora da Sintonia** | `> 18` | **0 pts** | Papel / Neutro | Vibração neutra |

- Quando o arco está aberto (na visualização secreta do Guia e na revelação final), as faixas exibem visualmente os números **`2 | 3 | 4 | 3 | 2`** sobre o semicírculo, permitindo leitura instantânea sem precisar de legenda complexa.

### 4.3 Controles do Ponteiro
Para funcionar bem tanto em celulares pequenos quanto no navegador (Web/PWA):
- **Arrastar / Toque direto no arco:** o jogador pode deslizar o dedo (ou mouse) sobre o mostrador para girar o ponteiro suavemente entre `0` e `100`.
- **Botões de ajuste fino (`-` / `+`):** botões discretos nas laterais para mover o ponteiro com precisão sem tampar o mostrador com o dedo.

---

## 5. Fluxo de Estados da Partida

```mermaid
flowchart TD
    SETUP["SETUP (Modo, Meta/Rodadas e Pacotes)"] --> PASS["PASS_TO_GUIDE (Passe o celular para o Guia)"]
    PASS --> REVEAL_GUIDE["GUIDE_REVEAL (Segure para Ver o Alvo)"]
    REVEAL_GUIDE -->|"Trocar espectro (1x)"| REVEAL_GUIDE
    REVEAL_GUIDE -->|"Alvo memorizado -> Esconder"| CLUE["CLUE_PHASE (Guia dá a dica)"]
    CLUE -->|"Dica dada -> Passar para a roda"| GUESS["TEAM_GUESS (Roda posiciona o ponteiro)"]
    GUESS -->|"Modo 2 Times + Roubo ativo"| OPP["OPPONENT_GUESS (Esquerda ou Direita?)"]
    GUESS -->|"Modo Cooperativo ou sem roubo"| RESULT["REVEAL_RESULT (Abre escudo + Pontos)"]
    OPP --> RESULT
    RESULT -->|"Ainda há rodadas / meta não atingida"| PASS
    RESULT -->|"Fim da partida"| OVER["MATCH_OVER (Pódio / Título de Sintonia)"]
    OVER -->|"Jogar Novamente"| SETUP
```

### Detalhamento de Cada Etapa
1. **`SETUP`**: Escolha do modo (*Cooperativo* ou *2 Times*), rodadas/meta, toggle de *Palpite Adversário* (no 2 Times) e seleção dos pacotes de espectros.
2. **`PASS_TO_GUIDE`**: Tela neutra (reaproveitando o padrão `PassPhoneGate`) informando de quem é a vez (ex.: *"Rodada 3 — Passe o celular para o Guia do Time Coral"*), sem exibir o alvo.
3. **`GUIDE_REVEAL`**:
   - Exibe os dois extremos do espectro sorteado (ex.: **CAFONA** ↔ **CHIQUE**).
   - O mostrador começa **fechado** (com escudo). O Guia utiliza o componente **"Segure para Ver o Alvo"** (`PressHoldCard` / botão de pressão contínua) para abrir temporariamente o escudo; ao soltar o dedo, o escudo fecha imediatamente, impedindo que alguém espie por acidente.
   - **Botão "Trocar Carta" (`1x por rodada`):** permite sortear outro espectro e novo alvo caso o Guia não goste ou não entenda o par sorteado.
   - Botão **"Esconder e Dar Dica"** avança para a próxima fase.
4. **`CLUE_PHASE`**:
   - Escudo travado/fechado; apenas os dois extremos ficam visíveis em destaque.
   - Campo de texto **opcional** (*"Anotar dica (opcional)"* — máx. 40 caracteres) caso o Guia queira deixar a dica escrita no topo da tela; se deixar em branco, basta falar em voz alta e tocar em **"Liberar para a Roda"**.
5. **`TEAM_GUESS`**:
   - Mostra o espectro (e a dica escrita, se preenchida) com o ponteiro interativo pronto para ser movido pela roda.
   - Botão **"Confirmar Palpite"** trava a posição do ponteiro.
6. **`OPPONENT_GUESS`** *(apenas no modo 2 Times com Roubo ativado)*:
   - Exibe o ponteiro travado sobre o escudo fechado.
   - O time adversário escolhe entre dois botões grandes: **`← Mais para a Esquerda`** ou **`Mais para a Direita →`**.
7. **`REVEAL_RESULT`**:
   - O escudo abre revelando as faixas coloridas (`2 | 3 | 4 | 3 | 2`) em contraste direto com o ponteiro escolhido.
   - Exibe o resumo da rodada: pontos ganhos, se houve bônus de roubo (`+1 pt` adversário) ou rodada extra (no Cooperativo) e placar atualizado.
   - Botão **"Próxima Rodada"** (ou **"Ver Resultado Final"**).
8. **`MATCH_OVER`**:
   - No **Cooperativo**: pontuação total, título de sintonia alcançado e resumo das melhores/piores rodadas.
   - No **2 Times**: time vencedor, placar final e histórico das rodadas.
   - Ações: **"Jogar Novamente"** (mesmas configurações) ou **"Voltar ao Início"**.

---

## 6. Regras de Conduta da Dica (Exibidas em "Como Jogar")

Para manter a graça do jogo na roda, um modal curto de regras lembra o Guia:
- **Pode:** palavras, expressões, pessoas famosas, filmes, músicas, comidas, situações ou objetos.
- **Não pode:** falar números/porcentagens (*"uns 70%"*), usar as próprias palavras dos extremos (*"meio cafona"*) ou dar mais de uma dica.

---

## 7. Casos de Borda e Proteções de UX

- **Anti-espiada ao passar o celular:** O alvo nunca fica visível ao entrar na tela `GUIDE_REVEAL` — só aparece enquanto o dedo estiver pressionando o botão de revelar.
- **Saída acidental:** Botão de voltar no topo exibe confirmação simples quando a partida já estiver em andamento.
- **Esgotamento de cartas:** Se o grupo jogar muitas partidas seguidas e esgotar os espectros dos pacotes selecionados, o baralho é reembaralhado automaticamente com `fisherYatesShuffle` sem travar.
- **Ajuste no Web/PWA:** O arraste do ponteiro deve funcionar tanto com eventos de toque (`PanResponder` / `Responder`) no Android/iOS quanto com clique/arraste do mouse no navegador, sempre apoiado pelos botões `-` e `+`.

---

## 8. Arquitetura Técnica Proposta (Para a Implementação)

Seguindo a estrutura do monorepo:

1. **`packages/shared/src/sintonia.ts`** *(exportado via `packages/shared/src/index.ts`)*:
   - Tipos (`SintoniaMode`, `SintoniaPackId`, `SintoniaSpectrum`, `SintoniaPhase`, `SintoniaRoundRecord`, `SintoniaMatchState`).
   - Constantes de pontuação (`SINTONIA_ZONES`) e catálogo inicial de `60+` espectros em PT-BR divididos nos 4 pacotes.
   - Funções puras testáveis: cálculo de pontuação (`scoreSintoniaGuess`), verificação de palpite adversário (`checkOpponentSideGuess`), sorteio de alvo e cálculo do título de sintonia.
2. **`packages/shared/test/sintonia.spec.ts`**:
   - Testes unitários cobrindo faixas `4 / 3 / 2 / 0`, bordas do arco (`0` e `100`), regra de roubo adversário (incluindo a exceção de `4 pts`) e títulos do modo cooperativo.
3. **`apps/mobile/src/components/SintoniaDial.tsx`**:
   - Componente SVG interativo reutilizável (estilo *Sketchbook*) com 3 modos de exibição:
     - `closed` (escudo fechado + ponteiro interativo)
     - `peek` (escudo aberto mostrando apenas o alvo para o Guia)
     - `revealed` (escudo aberto comparando alvo + ponteiro travado)
4. **`apps/mobile/app/sintonia/local.tsx`**:
   - Tela completa do fluxo `SETUP -> MATCH_OVER`, reaproveitando `ScreenHeader`, `NarodaButton`, `PassPhoneGate`, `PressHoldCard` e `COLORS.gameSintonia`.
5. **`apps/mobile/app/index.tsx`**:
   - Remover a badge `"Em breve"` do card **Sintonia**, exibir badge `"2+ jogadores"` e conectar `onPress` à rota `/sintonia/local`.

---

## 9. Evolução Futura (Fora deste Escopo)

- **Modo Multiplayer (Vários Celulares):** O Guia vê o alvo no próprio celular; cada jogador da roda envia seu palpite individual no próprio arco (ou votam em conjunto) via Socket.IO, reaproveitando o motor puro de `packages/shared/src/sintonia.ts`.
