import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  CatalogBootstrapResponse,
  DEFAULT_CATALOG,
  DifficultyLevel,
} from '@naroda/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getVersion(): Promise<{ contentVersion: string }> {
    if (!this.prisma.dbConnected) {
      return { contentVersion: DEFAULT_CATALOG.contentVersion };
    }
    try {
      const meta = await this.prisma.contentMeta.findUnique({ where: { id: 'default' } });
      return { contentVersion: meta?.contentVersion ?? DEFAULT_CATALOG.contentVersion };
    } catch {
      return { contentVersion: DEFAULT_CATALOG.contentVersion };
    }
  }

  async getBootstrap(): Promise<CatalogBootstrapResponse> {
    if (!this.prisma.dbConnected) {
      return DEFAULT_CATALOG;
    }

    try {
      const [meta, decks, pairs, categories] = await Promise.all([
        this.prisma.contentMeta.findUnique({ where: { id: 'default' } }),
        this.prisma.whoAmIDeck.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            cards: {
              where: { isActive: true },
            },
          },
        }),
        this.prisma.impostorWordPair.findMany({ where: { isActive: true } }),
        this.prisma.adedonhaCategory.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        }),
      ]);

      if (!decks.length || !pairs.length || !categories.length) {
        return DEFAULT_CATALOG;
      }

      return {
        contentVersion: meta?.contentVersion ?? DEFAULT_CATALOG.contentVersion,
        whoAmIDecks: decks.map((deck) => ({
          id: deck.id,
          slug: deck.slug,
          name: deck.name,
          description: deck.description,
          emoji: deck.emoji,
          colorHex: deck.colorHex,
          cards: deck.cards.map((card) => ({
            id: card.id,
            text: card.text,
            difficulty: card.difficulty as DifficultyLevel,
          })),
        })),
        impostorPairs: pairs.map((pair) => ({
          id: pair.id,
          category: pair.category,
          citizenWord: pair.citizenWord,
          impostorWord: pair.impostorWord,
          difficulty: pair.difficulty as DifficultyLevel,
        })),
        adedonhaCategories: categories.map((cat) => ({
          id: cat.id,
          name: cat.name,
          isDefault: cat.isDefault,
        })),
      };
    } catch (error) {
      this.logger.warn(`Falha lendo catálogo do banco (${String(error)}). Retornando fallback.`);
      return DEFAULT_CATALOG;
    }
  }
}
