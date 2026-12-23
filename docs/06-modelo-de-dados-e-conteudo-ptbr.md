# NaRoda-App — Modelo de Dados e Curadoria de Conteúdo PT-BR

> **Documento:** `06-modelo-de-dados-e-conteudo-ptbr.md`  
> **Status:** Especificação Oficial de Dados e Conteúdo  
> **ORM / Banco:** Prisma ORM (`6.19.3`) + PostgreSQL 16 (Local via Docker / Nuvem via Neon Free)

---

## 1. Fronteira de Armazenamento (O que fica onde?)

Para manter latência mínima em jogos em tempo real, funcionamento **100% offline** em 1 celular e custo **R$ 0,00**, os dados são separados em três camadas bem definidas:

| Camada | Tecnologia | O que armazena | Tempo de Vida |
| :--- | :--- | :--- | :--- |
| **Persistência Central (Catálogo)** | **PostgreSQL (Neon Free)** via Prisma ORM | `ContentMeta`, baralhos e cartas de *Quem Sou Eu?*, pares de palavras de *Quem é o Impostor?* e categorias padrão de *Adedonha*. | Permanente (versionado por `contentVersion`). |
| **Estado Efêmero de Partida** | **Memória RAM do NestJS (`RoomStoreService`)** | Salas ativas, código de sala, conexões, rascunhos/respostas da Adedonha, votos secretos e placar da sessão. | Até `30 minutos` sem atividade (TTL automático). |
| **Cache e Perfil Local** | **`AsyncStorage` no celular** | `@naroda:profile` (`playerId`, `nickname`, `avatar`), `@naroda:catalog` (cópia offline completa do catálogo), `@naroda:impostor-local-players` (lista de amigos salva no modo 1 celular). | Permanente no aparelho do usuário. |

> **Fallback Gracioso:** O pacote `@naroda/shared` embarca o `DEFAULT_CATALOG` completo em TypeScript. Assim, mesmo se um usuário abrir o app sem internet na primeira vez (ou se o desenvolvedor rodar a API sem subir o Docker Postgres localmente), o NaRoda-App funciona **imediatamente sem tela quebrada**.

---

## 2. Diagrama Entidade-Relacionamento (PostgreSQL)

```mermaid
erDiagram
    ContentMeta {
        string id PK
        string contentVersion
        datetime updatedAt
    }

    WhoAmIDeck {
        string id PK
        string slug UK
        string name
        string description
        string emoji
        string colorHex
        boolean isActive
        int sortOrder
    }

    WhoAmICard {
        string id PK
        string deckId FK
        string text
        string difficulty
        boolean isActive
    }

    ImpostorWordPair {
        string id PK
        string category
        string citizenWord
        string impostorWord
        string difficulty
        boolean isActive
    }

    AdedonhaCategory {
        string id PK
        string name UK
        boolean isDefault
        boolean isActive
        int sortOrder
    }

    WhoAmIDeck ||--o{ WhoAmICard : "possui"
```

---

## 3. Estratégia de Versionamento, Seed e Sync Offline

1. **Fonte Inicial Idempotente (`prisma/seed.ts`):**
   - Lê diretamente o `DEFAULT_CATALOG` de `@naroda/shared` e executa `upsert` de cada baralho, carta, par do impostor e categoria — rodar o seed várias vezes nunca duplica registros.
2. **Sincronização Incremental no App Mobile:**
   - Ao abrir o app (em paralelo com o *Warm-up Ping* `GET /api/health`), o `useCatalogStore` consulta `GET /api/catalog/version`.
   - Somente se a `contentVersion` da API for diferente da salva no `AsyncStorage`, o app baixa `GET /api/catalog/bootstrap` e atualiza o cache offline.
   - Se estiver sem internet, mantém silenciosamente o cache existente (ou o `DEFAULT_CATALOG` embutido).

---

## 4. Diretrizes de Curadoria PT-BR dos 3 Jogos

### 4.1 *Quem Sou Eu?* (Meta MVP: 6 baralhos, 180+ cartas)
- **Reconhecimento Imediato:** Evitar referências de nicho extremo; priorizar itens que qualquer brasileiro entre 15 e 50 anos reconhece na roda e consegue imitar ou descrever em 5 segundos.
- **Diversidade de Baralhos:** *Churrasco & Comidas BR*, *Cultura & Resenha BR*, *Animais*, *Filmes & Séries*, *Música & Celebridades*, *Objetos & Lugares*.
- **Tamanho Ideal:** 1 a 3 palavras curtas (cabe em fonte gigante de `56px` em paisagem sem quebrar em 4 linhas).

### 4.2 *Quem é o Impostor?* (Meta MVP: 60+ pares equilibrados)
- **Proximidade Semântica Justa (Modo Palavra Disfarçada):**
  - **Bom par:** `Picanha` vs `Alcatra` (ambos são cortes de churrasco; dá para blefar e também desmascarar com dica esperta).
  - **Par ruim (muito distante):** `Picanha` vs `Bicicleta` (o impostor descobre na primeira dica e a graça acaba).
  - **Par ruim (sinônimo idêntico):** `Mandioca` vs `Aipim` (impossível diferenciar).
- **Variedade de Categorias:** *Churrasco, Comidas de Boteco, Praia & Verão, Futebol, Lugares, Objetos do Dia a Dia, Animais, Profissões, Festas & Rolês*.

### 4.3 *Adedonha / Stop!* (Meta MVP: 36 categorias)
- Combinar **clássicos universais** (*Nome, Animal, Comida ou Fruta, CEP, Objeto, Cor, Profissão, Marca*) com **categorias de resenha brasileira** (*Minha Sogra É..., Tem no Churrasco, Desculpa de Atraso, Gíria ou Expressão, Botequim, Vilão ou Herói*) que geram as melhores risadas na hora da votação.
- **Normalização Padrão:** `normalizePtBr()` remove acentos (`NFD`), pontuações e espaços extras para que `"São Paulo"` e `"sao paulo"` empatem com justiça (`5 pts` cada) e `"Águia"` valide na letra `A`.
