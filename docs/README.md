# Pasta Central de Regras e Definições — NaRoda-App

Esta pasta (`docs/`) é a **fonte única da verdade (Single Source of Truth)** para visão de produto, regras de negócio, arquitetura técnica, padrões de experiência e especificações de cada jogo do **NaRoda-App**.

Qualquer nova funcionalidade, jogo ou decisão técnica deve estar alinhada aos princípios registrados aqui antes de ser implementada no código.

> **Acesso duplo (APK ou navegador):** o NaRoda-App funciona tanto para quem quer **baixar e instalar o `.apk` no Android** quanto para quem prefere **jogar direto online pelo navegador** (Android, iPhone ou computador, via GitHub Pages / PWA), sem instalar nada — e ambos jogam juntos na mesma sala multiplayer.

---

## Documentos Oficiais

| Documento | Descrição | Status |
| :--- | :--- | :--- |
| [01-visao-do-produto.md](./01-visao-do-produto.md) | O que é o NaRoda-App, princípios (zero login, R$ 0,00, offline-first em 1 celular, uso via APK ou online no navegador), modos de jogo, catálogo inicial e pesquisa de referências do mercado. | Ativo |
| [02-arquitetura-e-stack.md](./02-arquitetura-e-stack.md) | Stack completa de ponta a ponta (React Native/Expo + TypeScript, Node.js/NestJS, Socket.IO, PostgreSQL/Prisma), hospedagem gratuita e estratégia real de distribuição via Android (`.apk`) e navegador online (`Web/PWA` para Android, iOS e PC). | Ativo |
| [03-regras-dos-jogos-mvp.md](./03-regras-dos-jogos-mvp.md) | Regras detalhadas, fluxos de estados, pontuação, proteções de UX e casos de borda de *Quem Sou Eu?*, *Quem é o Impostor?* e *Adedonha (Stop!) Multiplayer*. | Ativo |
| [04-contratos-socket-e-api.md](./04-contratos-socket-e-api.md) | Contratos oficiais REST e Socket.IO, schemas Zod, códigos de erro, papéis privados e fluxo do STOP! atômico. | Ativo |
| [05-design-system-e-ux.md](./05-design-system-e-ux.md) | Identidade visual *"Noite na Roda"*, tokens Dark-First, cores por jogo, tipografia de leitura à distância e componentes críticos de UX. | Ativo |
| [06-modelo-de-dados-e-conteudo-ptbr.md](./06-modelo-de-dados-e-conteudo-ptbr.md) | Modelagem PostgreSQL/Prisma, fronteira Banco vs. Memória vs. `AsyncStorage`, seed versionado e curadoria PT-BR. | Ativo |
| [07-roadmap-mvp-e-guia-de-execucao.md](./07-roadmap-mvp-e-guia-de-execucao.md) | Fatias do MVP, execução local (com ou sem Docker), testes em celulares no Wi-Fi e guia de deploy gratuito (GitHub Pages Web/PWA + APK sob demanda + API). | Ativo |
| [08-especificacao-sintonia.md](./08-especificacao-sintonia.md) | Especificação completa do jogo **Sintonia** (estilo *Wavelength*) para **1 Celular (Offline)** com modos Cooperativo e 2 Times, faixas de pontuação, fluxo de telas e arquitetura proposta. | Em revisão |
| [09-especificacao-bomba-de-palavras.md](./09-especificacao-bomba-de-palavras.md) | Regras do jogo **Bomba de Palavras** para **1 Celular (Offline)**: modos Bomba (pavio secreto) e 5 Segundos, conteúdo e som. | Ativo |
| [10-especificacao-resposta-secreta.md](./10-especificacao-resposta-secreta.md) | Regras do jogo **Resposta Secreta** (estilo *Quiplash*) para **Vários Celulares**: fases, voto anônimo, pontuação e regras de servidor. | Ativo |
| [Guia-Como-Baixar-e-Instalar-NaRoda.pdf](./Guia-Como-Baixar-e-Instalar-NaRoda.pdf) | Guia visual pronto para compartilhar com amigos: como gerar o `NaRoda.apk`, instalar no Android, usar via PWA no iPhone e testar no Wi-Fi. | Ativo |

---

## Como Evoluir a Documentação

Toda nova mecânica de jogo pós-MVP (*Quem é Mais Provável?*, *Mestre do Blefe*, *Sintonia*, *Telefone Sem Fio*) deve começar por uma especificação nesta pasta antes de alterar os contratos em `packages/shared`.
