# NaRoda-App — Design System e Diretrizes de UX

> **Documento:** `05-design-system-e-ux.md`  
> **Status:** Guia Oficial de Interface e Experiência  
> **Identidade:** **"Noite na Roda"** — Dark-First, alto contraste e leitura rápida à distância

---

## 1. Filosofia Visual: "Noite na Roda"

O **NaRoda-App** é usado em churrascos à noite, salas com meia-luz, bares e encontros de sofá. O design segue três regras:
1. **Dark-First Nativo:** Fundos escuros profundos reduzem o brilho incômodo no rosto dos amigos, destacam as cores de cada jogo e economizam bateria em telas OLED.
2. **Contraste de Mesa (3 Metros):** Palavras do *Quem Sou Eu?*, código da sala e a letra sorteada da *Adedonha* precisam ser lidos de relance por quem está do outro lado da mesa.
3. **Ergonomia de Uma Mão:** Ações principais ficam sempre na metade inferior da tela, com botões altos (`52px` a `60px`) fáceis de acertar em pé ou conversando.

---

## 2. Tokens de Cor e Identidade por Jogo

### 2.1 Superfícies e Textos
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `bgPrimary` | `#0D0F17` | Fundo principal de todas as telas |
| `bgCard` | `#171A29` | Cartões, listas de jogadores e painéis |
| `bgElevated` | `#22273B` | Inputs, chips inativos, botões secundários e modais |
| `border` | `#2F3651` | Divisórias e contornos discretos |
| `textPrimary` | `#F8FAFC` | Títulos, palavras do jogo e leitura principal (contraste > 15:1) |
| `textSecondary` | `#94A3B8` | Legendas, instruções curtas e subtítulos |
| `textMuted` | `#64748B` | Rótulos auxiliares e itens desabilitados |

### 2.2 Marca e Cores Semânticas dos Jogos
| Token | Hex | Aplicação |
| :--- | :--- | :--- |
| `brandPrimary` | `#FF6B35` | **Laranja Brasa** — CTA principal, destaques da marca NaRoda |
| `brandSecondary` | `#8B5CF6` | **Roxo Festa** — Ações de sala multiplayer e estados de espera |
| `gameWhoAmI` | `#F59E0B` | **Amarelo Solar** — *Quem Sou Eu?* (energia e mímica) |
| `gameImpostor` | `#EF4444` | **Vermelho Mistério** — *Quem é o Impostor?* (tensão e blefe) |
| `gameAdedonha` | `#06B6D4` | **Ciano Elétrico** — *Adedonha / Stop!* (agilidade e tempo real) |
| `success` | `#16A34A` | **Verde Acerto** — Acertou, conectado, resposta válida |
| `warning` | `#D97706` | **Âmbar Atenção** — Passou, alerta de letra errada, em disputa |
| `danger` | `#DC2626` | **Vermelho Perigo** — Botão `STOP!`, anular resposta (`👎`), expulsar |

---

## 3. Tipografia, Espaçamento e Dimensões

| Token | Tamanho / Peso | Uso Principal |
| :--- | :--- | :--- |
| `foreheadWord` | `56px` / `900` | Palavra central gigante no *Quem Sou Eu?* em modo paisagem |
| `heroLetter` | `64px` / `900` | Letra sorteada na roleta e cabeçalho da *Adedonha* |
| `roomCode` | `32px` / `900` (monospace) | Código da sala em 5 blocos individuais (`R` `O` `D` `A` `7`) |
| `titleLg` | `26px` / `800` | Título da tela / nome do jogo |
| `titleMd` | `20px` / `700` | Cabeçalho de seção / card principal |
| `body` | `16px` / `500` | Textos de instrução, inputs e nomes de jogadores |
| `caption` | `13px` / `600` | Badges de modo (`1 CELULAR`, `OFFLINE`, `ONLINE`) e contadores |

- **Escala de espaçamento:** múltiplos de `4px` (`4, 8, 12, 16, 20, 24, 32`).
- **Raios de borda:** `12px` (inputs/chips), `16px` (botões/subcards), `22px` (cards de jogo/modais), `999px` (badges/pills).
- **Alvos de toque:** botões primários com altura mínima de **`56px`**; chips de resposta/voto com altura mínima de **`44px`**.

---

## 4. Componentes Críticos de UX dos 3 Jogos

### 4.1 `PressHoldCard` — Proteção Anti-Espiada (*Quem é o Impostor?*)
- Nasce fechado com textura escura, ícone de cadeado/olho e instrução **"SEGURE PARA REVELAR"**.
- Usa `onPressIn` para exibir o papel/palavra e `onPressOut` para **ocultar instantaneamente** (no mesmo frame) ao tirar o dedo da tela.
- Dispara `Haptics.impactAsync` ao revelar, confirmando o toque sem precisar olhar o botão de lado.

### 4.2 `PassPhoneGate` — Troca Segura de Aparelho (`1 Celular`)
- Tela cheia neutra entre um jogador e outro: **"Passe o celular para [Nome]"**.
- O botão de avançar só aparece após o jogador confirmar que já viu sua carta, impedindo toques acidentais que entregam o papel do amigo.

### 4.3 `ForeheadArena` — Modo Testa (*Quem Sou Eu?*)
- Trava em **`LANDSCAPE`** + ativa **`KeepAwake`** enquanto o jogo roda.
- Exibe indicador claro de inclinação na tela de espera (`FOREHEAD_WAIT`) + botão grande **"Começar"** como fallback universal (essencial em Web/PWA ou aparelhos sem sensor).
- Flash de tela inteira de **`800ms`** em Verde (`ACERTOU! +1`) ou Âmbar (`PASSOU!`) com ícone grande e texto centralizado — reforça o feedback tanto para o jogador quanto para a roda que está olhando a tela.
- Botões discretos nas laterais direita (Acertou) e esquerda (Passou) permitem jogar mesmo apenas com toque.

### 4.4 `StopActionFooter` — Barra Inferior da Adedonha
- Fica fixada no rodapé fora da rolagem dos campos de categoria.
- Enquanto faltam categorias válidas, exibe contador objetivo (ex.: `"Faltam 2 categorias válidas"`).
- Assim que todas as categorias passam no filtro anti-spam local, o botão muda instantaneamente para Vermelho/Branco de alto contraste: **`STOP!`**.

### 4.5 `RoomCodeQrCard` — Entrada Rápida no Lobby
- Exibe o código em **5 caixas grandes individuais** (para leitura fácil em voz alta) + **QR Code vetorial** renderizado em alto contraste (fundo branco dentro de moldura arredondada) para leitura rápida por qualquer câmera de celular.
- Inclui botão *"Copiar Código / Link"* para mandar no grupo do WhatsApp em 1 toque.

---

## 5. Acessibilidade e Decisão Técnica de Estilização

1. **Redundância Semântica (Daltônicos):** Nenhuma informação depende exclusivamente de cor. Todo estado combina **cor + ícone + texto** (ex.: `✅ Válida`, `👎 Anulada`, `⏭️ Passou`, `⚠️ Letra diferente`).
2. **Feedbacks Multissensoriais com Fallback:** Vibração (`expo-haptics`) sempre protegida para dispositivos Web/navegadores que não suportam o recurso.
3. **Implementação Técnica (Expo SDK 58 / React 19):**
   - A camada visual é construída com **Design Tokens fortemente tipados** (`apps/mobile/src/theme/tokens.ts`) + **`StyleSheet.create`** nativo do React Native.
   - **Por que não NativeWind v4 aqui?** Com `react-native@0.88.2`, `react@19.3.0` e `react-native-reanimated@4.7.1`, o NativeWind v4 apresenta conflitos de *peer dependency* e overhead de CSS-interop no Metro Web. Usar tokens tipados + `StyleSheet` entrega **zero conflitos**, bundle menor e paridade visual idêntica entre Android `.apk` e iPhone `PWA` a 60fps.
