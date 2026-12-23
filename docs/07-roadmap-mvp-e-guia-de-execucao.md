# NaRoda-App — Roadmap do MVP e Guia de Execução & Deploy R$ 0,00

> **Documento:** `07-roadmap-mvp-e-guia-de-execucao.md`  
> **Status:** Guia Prático de Desenvolvimento, Testes e Publicação Gratuita

---

## 1. Fatias do MVP Implementadas

| Fatia | Escopo | Status Base |
| :--- | :--- | :--- |
| **Fatia 0 — Fundação & Contratos** | Monorepo `pnpm`, `.npmrc`, `docker-compose.yml`, `@naroda/shared` (Zod, normalização PT-BR, anti-spam, gerador de código e catálogo de 180+ cartas / 60+ pares / 36 categorias). | Incluído no MVP |
| **Fatia 1 — Backend Autoritativo** | `@naroda/api` (NestJS + Socket.IO + Prisma com fallback automático ao catálogo embutido), `RoomStoreService`, `ImpostorEngine`, `AdedonhaEngine`, testes unitários e E2E reais com múltiplos clientes Socket.IO. | Incluído no MVP |
| **Fatia 2 — App Hub & Jogos 1 Celular** | `@naroda/mobile` (Expo SDK 58 + Expo Router) com Home Hub, perfil local sem login, *Warm-up Ping*, **Quem Sou Eu?** completo (offline + sensor + ajuste manual) e **Quem é o Impostor? (1 Celular)**. | Incluído no MVP |
| **Fatia 3 — Salas Multiplayer em Tempo Real** | Lobby com Código + QR Code, **Quem é o Impostor? Online** (papel privado, discussão, votação secreta, último chute) e **Adedonha / Stop! Online** (roleta, trava atômica, envio automático, contestação `👎` ao vivo e pódio). | Incluído no MVP |
| **Pós-MVP** | Novos jogos (*Quem é Mais Provável?*, *Mestre do Blefe*, *Sintonia*, *Telefone Sem Fio*), áudios personalizados, histórico de partidas e *EAS Update* contínuo. | Backlog |

---

## 2. Como Rodar Localmente

### 2.1 Pré-requisitos
- Node.js `>= 20` (validado em `v26.15.0`) e `pnpm` (`>= 9`, validado em `11.16.0`).
- **Docker Desktop** *(opcional para desenvolvimento inicial!)* — a API já sobe perfeitamente com o catálogo embutido se o PostgreSQL local estiver desligado.

### 2.2 Instalação e Primeiro Uso
```bash
# 1. Instalar dependências do monorepo
pnpm install

# 2. Compilar o pacote compartilhado e gerar o client Prisma
pnpm --filter @naroda/shared build
pnpm --filter @naroda/api prisma:generate
```

### 2.3 (Opcional) Subir PostgreSQL Local com Docker
```bash
cp .env.example .env
docker compose up -d
pnpm db:push
pnpm db:seed
```

### 2.4 Subir API e App Mobile / Web
Em terminais separados:
```bash
# Terminal 1 — Backend NestJS + Socket.IO (porta 3333)
pnpm dev:api

# Terminal 2 — App Mobile (Expo Go / Emulador)
pnpm dev:mobile

# Ou para testar rapidamente no navegador (Web / PWA)
pnpm dev:web
```

---

## 3. Como Testar Multiplayer em Casa

### 3.1 No Computador (Várias Abas Web)
1. Rode `pnpm dev:api` e `pnpm dev:web`.
2. Abra **3 abas** do navegador em `http://localhost:8081` (cada aba usa um `playerId` se você abrir janela anônima ou limpar armazenamento — ou use 1 aba normal + 1 janela anônima + 1 celular).
3. Crie a sala em uma aba, copie o código de 5 caracteres e entre nas outras.

### 3.2 Em Celulares Reais na Mesma Rede Wi-Fi
1. Descubra o IP local da sua máquina (`ipconfig` no Windows — ex.: `192.168.0.15`).
2. Defina a variável de ambiente apontando para esse IP antes de iniciar o Expo:
   ```powershell
   $env:EXPO_PUBLIC_API_URL="http://192.168.0.15:3333"
   pnpm dev:mobile
   ```
3. Certifique-se de que o Firewall do Windows permite conexões na porta `3333` na rede privada.

---

## 4. Comandos de Validação e Qualidade
```bash
pnpm --filter @naroda/shared build   # Build de tipos e schemas compartilhados
pnpm -r typecheck                    # Checagem TypeScript estrita nos 3 pacotes
pnpm -r test                         # Testes unitários + E2E Socket.IO real
pnpm --filter @naroda/api build      # Build de produção NestJS
```

---

## 5. Checklist de Deploy 100% Gratuito (R$ 0,00)

### 5.1 Banco PostgreSQL — **Neon (Free Tier)**
1. Crie uma conta gratuita em `neon.tech` (sem cartão de crédito) e crie o projeto `naroda-app`.
2. Copie a connection string (`DATABASE_URL`).
3. Na sua máquina, rode `DATABASE_URL="<url>" pnpm db:push` e `DATABASE_URL="<url>" pnpm db:seed`.

### 5.2 Backend NestJS + Socket.IO — **Render (Free Web Service)**
1. Crie um *Web Service* gratuito em `render.com` conectado ao repositório GitHub.
2. Configurações recomendadas:
   - **Build Command:** `pnpm install && pnpm --filter @naroda/shared build && pnpm --filter @naroda/api prisma:generate && pnpm --filter @naroda/api build`
   - **Start Command:** `node apps/api/dist/main.js`
   - **Health Check Path:** `/api/health`
   - **Env Vars:** `DATABASE_URL` (do Neon), `PORT=3333`, `CORS_ORIGIN=*` (ou domínio do seu PWA).

### 5.3 Web / PWA para Jogar Online sem Baixar APK — **GitHub Pages (Free)**
O workflow `.github/workflows/deploy-web-pwa.yml` publica automaticamente a versão Web/PWA a cada `git push` na branch `main` em:
- **URL pública:** `https://rafaelviana-dev.github.io/naroda-app`
- **Para quem serve:** qualquer pessoa no **Android, iPhone ou computador** que não quiser baixar o `.apk` joga direto pelo navegador (e na mesma sala multiplayer com quem instalou o `.apk`).
- **Offline via PWA:** o build gera `sw.js` e `404.html` (`scripts/postprocess-pwa.mjs`), permitindo fixar o app na tela inicial (*Compartilhar -> Adicionar à Tela de Início* no iPhone ou *Instalar aplicativo* no Android) e jogar os modos de 1 celular offline após o primeiro acesso.
- **API customizada:** para apontar para uma URL do Render diferente da padrão (`https://naroda-api.onrender.com`), configure a variável `EXPO_PUBLIC_API_URL` em *Settings -> Secrets and variables -> Actions -> Variables* (ou cole no ícone de engrenagem dentro do próprio app).

### 5.4 APK Android (Opcional) — **GitHub Actions + GitHub Releases (Free)**
Para quem prefere baixar e instalar o aplicativo nativo no Android (com acesso ao sensor de inclinação no *Quem Sou Eu?* e uso offline imediato):
- **Download fixo da última versão:** `releases/latest/download/NaRoda.apk`
- **Como gerar uma nova versão (`.github/workflows/build-android-apk.yml`):** o build do APK **não roda mais em todo `git push` na `main`**, mantendo o deploy da página Web/PWA rápido. Para gerar um novo `.apk`, dispare sob demanda por:
  - **GitHub Actions -> Gerar APK Android (NaRoda) -> Run workflow**; ou
  - **Tag de versão:** `git tag v1.1.0 && git push origin v1.1.0`
- O workflow usa cache do Gradle (`gradle/actions/setup-gradle@v6`) e compila apenas `arm64-v8a,armeabi-v7a` para reduzir tempo de build e tamanho do arquivo.
- *(Alternativa via EAS Build)*: `apps/mobile/eas.json` também traz o perfil `preview` configurado com `"buildType": "apk"` (limite de 15 builds grátis/mês na Expo).
