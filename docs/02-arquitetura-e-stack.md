# NaRoda-App — Arquitetura e Stack Tecnológica de Ponta a Ponta

> **Documento:** `02-arquitetura-e-stack.md`  
> **Status:** Definição Oficial de Engenharia  
> **Restrição Orçamentária:** **R$ 0,00** (infraestrutura, banco de dados, build e distribuição nos celulares)

---

## 1. Premissas de Arquitetura

A stack do **NaRoda-App** foi desenhada para atender quatro objetivos simultâneos:

1. **Simplicidade e Velocidade de Desenvolvimento:** Uma única linguagem de ponta a ponta (**TypeScript**), permitindo compartilhar tipos, eventos de tempo real e validações entre Frontend e Backend.
2. **Tecnologias Recentes e Fortes no Mercado:** Uso das stacks escolhidas e consolidadas no mercado (**React Native + TypeScript**, **Node.js + NestJS**, **Socket.IO**, **PostgreSQL**), complementadas por ferramentas modernas padrão de indústria.
3. **Custo Estrito de R$ 0,00:** Zero mensalidade de servidor, zero custo de banco de dados e **zero taxa de loja** (sem os US$ 25 da Google Play Console e sem os US$ 99/ano da Apple Developer Program).
4. **Instalação Real nos Celulares (Seu e dos Amigos):** Estratégia prática para distribuir e atualizar o app nos celulares Android e permitir participação imediata de amigos com iPhone na mesma sala multiplayer.

---

## 2. Visão Geral da Stack Ponta a Ponta

| Camada | Tecnologia Principal | Papel no Projeto | Custo |
| :--- | :--- | :--- | :--- |
| **Monorepo** | `pnpm` Workspaces | Organizar Mobile, API e pacote compartilhado no mesmo repositório | R$ 0,00 |
| **App Mobile (Android & Web/PWA)** | **React Native + TypeScript + Expo** | Base única compilando app nativo Android (`.apk`) e PWA Web para iPhone | R$ 0,00 |
| **Navegação Mobile** | **Expo Router** | Rotas por arquivo e suporte a Deep Link / QR Code para entrar direto na sala | R$ 0,00 |
| **UI e Animações** | **Design Tokens + StyleSheet + Reanimated** | Estilização tipada de alto contraste compatível com Expo SDK 58 / React 19 (Android + Web PWA) | R$ 0,00 |
| **Estado e Cache Offline** | **Zustand + AsyncStorage** | Estado de partida leve e cache local dos baralhos para jogos 100% offline | R$ 0,00 |
| **Backend** | **Node.js (LTS) + TypeScript + NestJS** | API REST (catálogo/health) e servidor autoritativo modular dos jogos | R$ 0,00 |
| **Tempo Real** | **Socket.IO (`@nestjs/platform-socket.io`)** | Salas multiplayer, sincronia de timers, botão *STOP!* justo e reconexão automática | R$ 0,00 |
| **Contratos e Validação** | **Zod** (`packages/shared`) | Contratos de eventos tipados e validação compartilhada cliente/servidor | R$ 0,00 |
| **Banco de Dados + ORM** | **PostgreSQL + Prisma ORM** | Persistência de jogos, baralhos, palavras/categorias e seeds em PT-BR | R$ 0,00 |
| **Hospedagem Backend** | **Render (Free Web Service)** *(alt.: Koyeb)* | Rodar NestJS + Socket.IO na nuvem sem cartão de crédito | R$ 0,00 |
| **Hospedagem PostgreSQL** | **Neon (Free Tier)** | Banco PostgreSQL serverless (1 GB grátis, acorda rápido e sem pausa de 7 dias) | R$ 0,00 |
| **Hospedagem PWA (iOS/Web)** | **Vercel ou Cloudflare Pages (Free)** | Disponibilizar o acesso instantâneo via navegador/PWA para amigos com iPhone | R$ 0,00 |
| **Distribuição & Updates** | **EAS Build / GitHub Releases + EAS Update** | Gerar `.apk` para Android e entregar atualizações OTA direto para os celulares | R$ 0,00 |

### Diagrama da Arquitetura

```mermaid
flowchart TD
    Android["Celular Android (App Nativo .apk via Expo)"] -->|"HTTPS / WebSocket (Socket.IO)"| API["Backend Node.js + NestJS + Socket.IO (Render Free)"]
    iPhone["Celular iPhone (Expo Web / PWA no Safari)"] -->|"HTTPS / WebSocket (Socket.IO)"| API
    PWAHost["Vercel / Cloudflare Pages (Hospedagem PWA Free)"] -->|"Entrega interface Web/PWA"| iPhone
    Android -->|"Offline-First (AsyncStorage Cache)"| LocalGames["Jogos de 1 Celular (Sem Internet)"]
    API -->|"Estado Efêmero das Salas (Latência Zero)"| MemState["Memória RAM do Servidor (Map de Salas e Timers)"]
    API -->|"Prisma ORM (Consultas e Catálogo)"| DB["PostgreSQL Serverless (Neon Free Tier)"]
```

---

## 3. Estrutura do Repositório (Monorepo)

Para manter tudo organizado sem complexidade excessiva de ferramentas pesadas, o repositório usará **pnpm workspaces**:

```text
naroda-app/
├── docs/                  # Pasta central de regras, visão e definições do produto
├── apps/
│   ├── mobile/            # App React Native + Expo + TypeScript (Android APK + Web/PWA)
│   └── api/               # Backend Node.js + NestJS + TypeScript + Socket.IO + Prisma
├── packages/
│   └── shared/            # Tipos TypeScript, schemas Zod e contratos de eventos Socket.IO
├── docker-compose.yml     # PostgreSQL local para desenvolvimento
└── package.json           # Scripts do workspace
```

**Por que `packages/shared` faz diferença?**  
Os nomes e payloads dos eventos em tempo real (ex.: `room:create`, `room:join`, `adedonha:stop`, `impostor:vote`) são definidos **uma única vez** em TypeScript + Zod. Se um campo mudar no backend, o app mobile acusa erro de compilação imediatamente antes mesmo de rodar.

---

## 4. Camada Frontend Mobile (e Web/PWA)

### 4.1 React Native + TypeScript + Expo (Managed Workflow)
Usar **React Native com Expo** é hoje o padrão oficial recomendado pelo próprio time do React Native — e resolve exigências específicas dos jogos do NaRoda sem precisar escrever código nativo em Kotlin/Swift:

- **`expo-sensors`**: Acesso ao acelerômetro/giroscópio para inclinar o celular na testa no *Quem Sou Eu?* (Acertou / Passou).
- **`expo-keep-awake`**: Impede a tela do celular de apagar enquanto está na testa do jogador ou durante uma rodada de *Adedonha*.
- **`expo-screen-orientation`**: Trava em modo paisagem (*landscape*) na hora do *Quem Sou Eu?* e volta para retrato (*portrait*) no menu.
- **`expo-haptics` e `expo-audio`**: Vibração e efeitos sonoros rápidos (contagem regressiva, acerto, botão *STOP!*).
- **`expo-camera`**: Leitura direta do QR Code para entrar na sala de um amigo sem digitar código.
- **Compilação Multiplataforma Real**: O mesmo código gera o aplicativo **Android (`.apk`)** e uma versão **Web / PWA** para quem usa iPhone.

### 4.2 Bibliotecas Complementares do Mobile
- **Expo Router**: Roteamento baseado em arquivos com suporte nativo a *Deep Links* (`naroda://join/RODA7` ou `https://naroda.app/join/RODA7`).
- **Design Tokens tipados (`src/theme/tokens.ts`) + `StyleSheet.create`**: Evita conflitos de *peer dependency* do NativeWind v4 com React 19 / Reanimated v4 no Expo SDK 58, garantindo paridade total entre Android `.apk` e iPhone `PWA` a 60fps (ver [05-design-system-e-ux.md](./05-design-system-e-ux.md)).
- **Zustand**: Gerenciamento de estado leve e sem boilerplate para armazenar sala atual, lista de jogadores, cronômetro e fase do jogo.
- **`@react-native-async-storage/async-storage`**: Persistência local do `playerId`, apelido/avatar e **cache completo dos baralhos de palavras**, garantindo funcionamento offline nos jogos de 1 celular.
- **`socket.io-client`**: Cliente de tempo real com reconexão automática configurada.

---

## 5. Camada Backend & Tempo Real

### 5.1 Node.js (LTS) + TypeScript + NestJS
O **NestJS** traz estrutura modular pronta (`RoomsModule`, `GamesModule`, `CatalogModule`, `HealthModule`), injeção de dependência, tipagem forte e integração de primeira classe com Socket.IO e Prisma — além de ser uma das stacks de backend Node.js mais valorizadas no mercado.

### 5.2 Análise Técnica: Socket.IO vs. Alternativas
Você perguntou se existe algo melhor que o **Socket.IO** para este caso. A comparação direta entre as opções mostra por que o **Socket.IO continua sendo a melhor escolha** para o NaRoda-App:

| Opção | Pontos Fortes | Por que escolher ou descartar no NaRoda-App |
| :--- | :--- | :--- |
| **Socket.IO (Recomendado)** | Salas nativas (`socket.join(code)`), reconexão automática com backoff, *acknowledgements* (confirmação de entrega), fallback HTTP polling e suporte nativo no NestJS (`@nestjs/platform-socket.io`). | **Ideal.** No churrasco o Wi-Fi falha e o celular apaga; o Socket.IO reconecta sozinho sem trabalho manual e permite servidor autoritativo justo (quem apertou *STOP!* primeiro ganha). |
| **`ws` (WebSocket puro)** | Levíssimo e mínimo overhead. | Exigiria implementar na mão gerenciamento de salas, heartbeat, fila de reconexão e roteamento de eventos que o Socket.IO já entrega prontos e testados. |
| **Colyseus** | Excelente framework de jogos multiplayer autoritativos com sincronia contínua de estado. | Mais voltado para jogos 2D/3D em tempo contínuo (movimento a 20-60 ticks/s). Para jogos baseados em turnos, cartas e rodadas de texto, adiciona complexidade desnecessária sobre o NestJS. |
| **Supabase Realtime** | Bom para broadcast simples e ouvir mudanças de tabelas no banco sem gerenciar servidor Node. | Não substitui um **servidor autoritativo**: no *Quem é o Impostor?*, o cliente não pode ter acesso às palavras dos outros ou sortear papéis no front; e no *Adedonha*, o servidor precisa arbitrar exatamente quem travou a rodada primeiro e rodar timers confiáveis. |

### 5.3 Identidade Sem Login (Sessão Efêmera Resiliente)
Como o app não possui cadastro nem senha:
1. Na primeira abertura, o celular gera um **`playerId` (UUID v4)** salvo no `AsyncStorage`.
2. Ao criar ou entrar em uma sala, o cliente envia `{ roomCode, playerId, nickname, avatar }`.
3. O servidor associa o `playerId` ao assento da sala.
4. **Reconexão sem perder a partida:** Se a tela apagar ou a rede cair, o celular reconecta enviando o mesmo `playerId` + `roomCode`; o servidor atualiza o `socket.id` daquele jogador e reenvia o estado atual da partida **filtrado apenas para o que ele pode ver** (nunca vazando o papel secreto dos outros).

### 5.4 Estado das Salas em Memória (Latência Zero e R$ 0,00)
- Salas ativas, timers, cartas distribuídas, respostas da Adedonha e votos ficam **em memória RAM no processo NestJS** (`Map<RoomCode, RoomState>`), com rotina automática de limpeza (TTL) após inatividade para não vazar memória.
- O acesso ao estado será encapsulado atrás de uma interface de repositório (`IRoomStore`). Assim, enquanto o projeto rodar em 1 instância gratuita, o custo é **R$ 0,00** e a velocidade é máxima; se um dia o app escalar para múltiplas instâncias, basta plugar o **@socket.io/redis-adapter** com **Upstash Redis (Free Tier)** sem reescrever os jogos.

---

## 6. Camada de Dados (PostgreSQL + Prisma ORM)

### 6.1 O que vai para o PostgreSQL vs. O que fica em Memória
Para manter o banco leve, rápido e dentro de qualquer limite gratuito:

- **Fica no PostgreSQL (Dados Persistentes / Conteúdo):**
  - Catálogo de jogos disponíveis e metadados (`Game`);
  - Baralhos e categorias em Português-BR (`Deck`, `Category`);
  - Palavras do *Quem Sou Eu?* e pares de palavras do *Quem é o Impostor?* (`WordCard`, `ImpostorPair`);
  - Versão de pacote de conteúdo (`contentVersion`) para o app baixar novidades só quando houver atualização e guardar no cache offline do celular;
  - Estatísticas anônimas agregadas opcionais (ex.: total de partidas jogadas).
- **Fica em Memória (Dados Efêmeros da Partida):**
  - Salas abertas, códigos de sala, lista momentânea de participantes, respostas da rodada de Adedonha e votos.

### 6.2 Por que Prisma ORM?
- Schema declarativo (`schema.prisma`) fácil de ler e versionar.
- Geração automática de cliente 100% tipado em TypeScript.
- Sistema de `prisma migrate` e `prisma/seed.ts` prático para popular centenas de palavras e categorias brasileiras em segundos.
- Em desenvolvimento local, um `docker-compose.yml` sobe o **PostgreSQL** na máquina em um único comando, sem depender de internet.

---

## 7. Infraestrutura e Hospedagem 100% Gratuita (R$ 0,00)

Todas as escolhas abaixo oferecem **Free Tier real e sem exigência obrigatória de cartão de crédito** para começar:

### 7.1 Banco de Dados PostgreSQL: **Neon (Free Tier)**
- **Por que Neon e não Supabase Free aqui?**  
  - O plano gratuito do **Supabase** **pausa o projeto inteiro após 7 dias de inatividade** (exigindo acessar o painel web manualmente para reativar). Se o grupo só jogar aos sábados ou a cada duas semanas, o app falharia na hora do churrasco.
  - O **Neon Free** oferece **1 GB de armazenamento**, não pede cartão e apenas hiberna a computação após 5 minutos ocioso — **acordando automaticamente em ~300–500ms** na primeira query recebida, sem intervenção manual.

### 7.2 Backend NestJS + Socket.IO: **Render (Free Web Service)** *(Alternativa: Koyeb Free)*
- Deploy direto via push no GitHub, SSL (`https://` / `wss://`) automático e suporte a WebSockets/Socket.IO sem exigir cartão de crédito no Render.
- **Limitação conhecida do Free Tier e como mitigamos no app:**  
  - O serviço gratuito do Render entra em modo *sleep* após **15 minutos sem tráfego HTTP/WS**, levando ~30 a 50 segundos para acordar na primeira conexão (*Cold Start*).
  - **Solução implementada no NaRoda-App:**
    1. Assim que qualquer pessoa abre a **tela inicial** do app, o cliente dispara um `GET /health` silencioso em segundo plano (*Warm-up Ping*), acordando a API enquanto o usuário ainda está escolhendo o jogo ou digitando o apelido.
    2. Jogos de **1 Celular** nunca esperam o servidor: abrem instantaneamente usando o cache offline.

### 7.3 Versão Web / PWA e Automação
- **Vercel ou Cloudflare Pages (Free Tier):** Hospeda a versão Web/PWA gerada pelo Expo gratuitamente com domínio HTTPS pronto.
- **GitHub (Actions + Releases):** Repositório privado/público, execução de testes/lint e hospedagem dos arquivos `.apk` gerados gratuitamente.

---

## 8. Como Você e Seus Amigos Baixam o App de Graça (R$ 0,00)

Um dos principais requisitos do projeto é você e seus amigos **baixarem e usarem o app nos celulares sem gastar R$ 1,00**. Como publicar nas lojas oficiais tem custo (Google Play cobra **US$ 25** taxa única; Apple App Store cobra **US$ 99/ano**), a estratégia será dividida conforme o sistema do celular de cada amigo:

### 8.1 Para Celulares Android — App Nativo Instalável (`.apk` a R$ 0,00)
1. **Gerar o arquivo `.apk` de graça:**
   - **Opção A (Na nuvem, sem instalar Android Studio):** **Expo EAS Build (Plano Free)** permite até **15 builds Android gratuitos por mês** gerando o `.apk` pronto para instalar em qualquer Android.
   - **Opção B (Ilimitado via GitHub Actions ou Local):** Rodar `npx expo prebuild` + build Gradle localmente ou em workflow gratuito do GitHub Actions — **zero limite mensal e R$ 0,00**.
2. **Como seus amigos baixam:**
   - Subimos o arquivo `NaRoda-vX.Y.Z.apk` no **GitHub Releases** (ou em um link curto / QR Code dentro da própria página web do app).
   - No WhatsApp do grupo ou lendo o QR Code no churrasco, quem tem Android baixa o `.apk`, confirma *"Instalar de fontes desconhecidas"* uma única vez e o app fica instalado com ícone na tela inicial funcionando inclusive offline.
3. **Atualizações sem mandar novo `.apk` (EAS Update — OTA Free):**
   - O plano gratuito da Expo oferece **atualizações OTA (Over-The-Air) grátis para até 1.000 usuários ativos/mês**. Sempre que corrigirmos bugs de interface ou adicionarmos telas/jogos em JS/TS, o app dos amigos atualiza automaticamente ao abrir.

### 8.2 Para Quem Prefere Jogar Online no Navegador (Android, iPhone ou PC) — Zero Custo via Expo Web / PWA
- **Não serve apenas para iPhone:** qualquer pessoa que não quiser baixar o `.apk` (inclusive no Android ou computador) pode jogar diretamente pelo navegador em `https://rafaelviana-dev.github.io/naroda-app` (GitHub Pages).
- **Transparência técnica (iOS):** a Apple não permite gerar nem instalar arquivos `.ipa` ou usar TestFlight em iPhones de terceiros sem pagar uma conta Apple Developer (**US$ 99/ano**), então a versão Web/PWA também resolve 100% do acesso no iPhone.
- **Como funciona na prática:** como o **Expo** compila a mesma base React Native + TypeScript para **Web / PWA**, basta abrir o link:
  1. O jogador abre o site ou lê o **QR Code da sala** diretamente no navegador (Chrome, Safari, etc.) — sem baixar nada.
  2. Opcionalmente, pode tocar em **Compartilhar -> Adicionar à Tela de Início** (iPhone) ou **Instalar aplicativo** (Android) para fixar como **PWA** em tela cheia e continuar usando os modos de 1 celular offline.
  3. Quem está no navegador conecta no **mesmo servidor Socket.IO** e joga em tempo real lado a lado na mesma sala com quem instalou o `.apk` no Android.

> **Resumo para o grupo de amigos:**  
> - **Prefere instalar (Android):** baixa e instala o `NaRoda.apk` direto pelo link/QR Code (funciona online e offline, com sensor de inclinação no *Quem Sou Eu?*).  
> - **Não quer baixar nada (Android, iPhone ou PC):** abre o link/QR Code direto no navegador (`https://rafaelviana-dev.github.io/naroda-app`) — pode fixar na tela inicial como PWA e joga junto na mesma sala em tempo real com quem usa o `.apk`.
