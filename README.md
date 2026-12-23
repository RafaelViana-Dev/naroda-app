# NaRoda-App

Hub mobile de *party games* (jogos presenciais para churrascos, resenhas e encontros de amigos) — **sem login**, **100% em Português-BR** e pensado para rodar com **custo R$ 0,00**.

## Jogos do MVP
- **Quem Sou Eu?** (`1 Celular` • Offline) — Celular na testa com sensor de inclinação, contagem regressiva, feedback sonoro/tátil e resumo com ajuste manual.
- **Quem é o Impostor?** (`1 Celular Offline` ou `Sala Multiplayer`) — Variantes *Clássico* e *Palavra Disfarçada*, proteção *"Segure para Revelar"*, votação e *Último Chute do Impostor*.
- **Adedonha / Stop! Multiplayer** (`Múltiplos Celulares` • Tempo Real) — Roleta sincronizada, lock atômico do botão `STOP!`, coleta automática, contestação ao vivo (`👎`) e placar `10 / 5 / 0`.

## Estrutura do Monorepo
- [`docs/`](./docs/README.md) — Pasta central de regras, visão do produto, arquitetura, contratos, design system e guia de deploy gratuito.
- `packages/shared` (`@naroda/shared`) — Tipos TypeScript, schemas Zod, normalização PT-BR, filtro anti-spam e catálogo inicial (180+ cartas, 60+ pares e 36 categorias).
- `apps/api` (`@naroda/api`) — Backend Node.js + NestJS + Socket.IO + Prisma ORM (com fallback automático ao catálogo embutido quando sem PostgreSQL local).
- `apps/mobile` (`@naroda/mobile`) — App React Native + TypeScript + Expo (Android `.apk` e Web/PWA para iPhone).

## Como Rodar em 2 Passos
```bash
pnpm install
pnpm --filter @naroda/shared build
```

Depois, em terminais separados:
```bash
# Terminal 1 — API NestJS + Socket.IO (porta 3333)
pnpm dev:api

# Terminal 2 — Web / PWA no navegador (ou pnpm dev:mobile para Expo Go)
pnpm dev:web
```

Para subir o PostgreSQL local (opcional), testar em múltiplos celulares no Wi-Fi ou fazer deploy gratuito (Neon + Render + Vercel + EAS Build `.apk`), consulte [docs/07-roadmap-mvp-e-guia-de-execucao.md](./docs/07-roadmap-mvp-e-guia-de-execucao.md).
