import { Injectable } from '@nestjs/common';
import { Prisma } from '@tradebridge/database';
import type { z } from 'zod';
import { PrismaService } from '../../infra/prisma.service.js';
import type { searchQuerySchema } from './catalog.controller.js';

interface SearchRow {
  id: string;
  name: string;
  slug: string;
  hs_code: string | null;
  moq: string;
  moq_unit: string;
  price_min_minor: bigint | null;
  price_max_minor: bigint | null;
  currency_code: string;
  origin_region: string | null;
  origin_city: string | null;
  is_sponsored: boolean;
  category_name: string;
  org_id: string;
  org_name: string;
  org_slug: string;
  verification_status: string;
  rank: number;
}

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.client.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { position: 'asc' },
      select: { id: true, slug: true, name: true, hsChapter: true },
    });
  }

  /**
   * Ranking: full-text relevance (weighted name/HS > description) blended with trigram
   * similarity so typos still match ("cotten towl"). All values are bound parameters.
   */
  async search(q: z.infer<typeof searchQuerySchema>) {
    const term = q.q;
    const filters: Prisma.Sql[] = [Prisma.sql`p.status = 'PUBLISHED'`, Prisma.sql`p.deleted_at IS NULL`, Prisma.sql`o.status = 'ACTIVE'`];
    // Fuzzy: every query word (≥3 chars, max 6) must closely match some word of the product or supplier name.
    const words = term.split(/\s+/).filter((w) => w.length >= 3).slice(0, 6);
    if (term) {
      const fuzzy = words.length
        ? Prisma.join(words.map((w) => Prisma.sql`greatest(word_similarity(${w}, p.name), word_similarity(${w}, o.display_name)) >= 0.45`), ' AND ')
        : Prisma.sql`false`;
      filters.push(Prisma.sql`(p.search_vector @@ websearch_to_tsquery('simple', ${term}) OR p.search_vector @@ websearch_to_tsquery('english', ${term}) OR (${fuzzy}))`);
    }
    if (q.category) filters.push(Prisma.sql`c.slug = ${q.category}`);
    if (q.hsCode) filters.push(Prisma.sql`p.hs_code LIKE ${`${q.hsCode}%`}`);
    if (q.region) filters.push(Prisma.sql`p.origin_region ILIKE ${q.region}`);
    if (q.maxMoq) filters.push(Prisma.sql`p.moq <= ${q.maxMoq}`);
    const rank = term
      ? Prisma.sql`ts_rank(p.search_vector, websearch_to_tsquery('english', ${term})) + word_similarity(${term}, p.name) + word_similarity(${term}, o.display_name) * 0.5`
      : Prisma.sql`0`;

    const rows = await this.prisma.client.$queryRaw<SearchRow[]>`
      SELECT p.id, p.name, p.slug, p.hs_code, p.moq::text AS moq, p.moq_unit, p.price_min_minor, p.price_max_minor, p.currency_code,
             p.origin_region, p.origin_city, p.is_sponsored, c.name AS category_name,
             o.id AS org_id, o.display_name AS org_name, o.slug AS org_slug, o.verification_status::text AS verification_status,
             (${rank})::float AS rank
      FROM products p
      JOIN organizations o ON o.id = p.organization_id
      JOIN categories c ON c.id = p.category_id
      WHERE ${Prisma.join(filters, ' AND ')}
      ORDER BY rank DESC, p.published_at DESC NULLS LAST
      LIMIT ${q.limit}`;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      hsCode: r.hs_code,
      moq: r.moq,
      moqUnit: r.moq_unit,
      priceRange: r.price_min_minor !== null ? { minMinor: r.price_min_minor.toString(), maxMinor: r.price_max_minor?.toString() ?? null, currency: r.currency_code } : null,
      origin: [r.origin_city, r.origin_region].filter(Boolean).join(', ') || null,
      sponsored: r.is_sponsored,
      category: r.category_name,
      supplier: { id: r.org_id, name: r.org_name, slug: r.org_slug, verificationStatus: r.verification_status },
    }));
  }
}
