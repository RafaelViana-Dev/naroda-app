import { DEFAULT_CATALOG } from '@naroda/shared';
import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  try {
    console.log('[Seed] Populando catálogo PT-BR do NaRoda-App...');

    await prisma.contentMeta.upsert({
      where: { id: 'default' },
      update: { contentVersion: DEFAULT_CATALOG.contentVersion },
      create: { id: 'default', contentVersion: DEFAULT_CATALOG.contentVersion },
    });

    for (let deckIdx = 0; deckIdx < DEFAULT_CATALOG.whoAmIDecks.length; deckIdx += 1) {
      const deck = DEFAULT_CATALOG.whoAmIDecks[deckIdx];
      await prisma.whoAmIDeck.upsert({
        where: { slug: deck.slug },
        update: {
          name: deck.name,
          description: deck.description,
          emoji: deck.emoji,
          colorHex: deck.colorHex,
          isActive: true,
          sortOrder: deckIdx,
        },
        create: {
          id: deck.id,
          slug: deck.slug,
          name: deck.name,
          description: deck.description,
          emoji: deck.emoji,
          colorHex: deck.colorHex,
          isActive: true,
          sortOrder: deckIdx,
        },
      });

      for (const card of deck.cards) {
        await prisma.whoAmICard.upsert({
          where: { id: card.id },
          update: { text: card.text, difficulty: card.difficulty, deckId: deck.id, isActive: true },
          create: {
            id: card.id,
            deckId: deck.id,
            text: card.text,
            difficulty: card.difficulty,
            isActive: true,
          },
        });
      }
    }

    for (const pair of DEFAULT_CATALOG.impostorPairs) {
      await prisma.impostorWordPair.upsert({
        where: { id: pair.id },
        update: {
          category: pair.category,
          citizenWord: pair.citizenWord,
          impostorWord: pair.impostorWord,
          difficulty: pair.difficulty,
          isActive: true,
        },
        create: {
          id: pair.id,
          category: pair.category,
          citizenWord: pair.citizenWord,
          impostorWord: pair.impostorWord,
          difficulty: pair.difficulty,
          isActive: true,
        },
      });
    }

    for (let i = 0; i < DEFAULT_CATALOG.adedonhaCategories.length; i += 1) {
      const cat = DEFAULT_CATALOG.adedonhaCategories[i];
      await prisma.adedonhaCategory.upsert({
        where: { name: cat.name },
        update: { isDefault: cat.isDefault, isActive: true, sortOrder: i },
        create: {
          id: cat.id,
          name: cat.name,
          isDefault: cat.isDefault,
          isActive: true,
          sortOrder: i,
        },
      });
    }

    const activeDeckSlugs = DEFAULT_CATALOG.whoAmIDecks.map((d) => d.slug);
    const activeCardIds = DEFAULT_CATALOG.whoAmIDecks.flatMap((d) => d.cards.map((c) => c.id));
    const activePairIds = DEFAULT_CATALOG.impostorPairs.map((p) => p.id);
    const activeCategoryNames = DEFAULT_CATALOG.adedonhaCategories.map((c) => c.name);

    await prisma.whoAmICard.updateMany({
      where: { id: { notIn: activeCardIds } },
      data: { isActive: false },
    });
    await prisma.whoAmIDeck.updateMany({
      where: { slug: { notIn: activeDeckSlugs } },
      data: { isActive: false },
    });
    await prisma.impostorWordPair.updateMany({
      where: { id: { notIn: activePairIds } },
      data: { isActive: false },
    });
    await prisma.adedonhaCategory.updateMany({
      where: { name: { notIn: activeCategoryNames } },
      data: { isActive: false },
    });

    console.log(
      `[Seed] Concluído! ${DEFAULT_CATALOG.whoAmIDecks.length} baralhos, ${DEFAULT_CATALOG.impostorPairs.length} pares do Impostor e ${DEFAULT_CATALOG.adedonhaCategories.length} categorias de Adedonha.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[Seed] Erro ao popular banco:', err);
  process.exit(1);
});
