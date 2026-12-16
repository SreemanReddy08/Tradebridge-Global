import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Public } from '../../common/decorators/auth.decorators.js';
import { ZodPipe } from '../../common/pipes/zod.pipe.js';
import { CatalogService } from './catalog.service.js';

export const searchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  category: z.string().max(120).optional(),
  hsCode: z.string().regex(/^\d{2,10}$/).optional(),
  region: z.string().max(100).optional(),
  maxMoq: z.coerce.number().positive().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Public discovery endpoints. Only PUBLISHED listings of ACTIVE organizations are visible. */
@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public()
  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Public()
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Get('search')
  @ApiOperation({ summary: 'Full-text + fuzzy (trigram) product and supplier search' })
  search(@Query(new ZodPipe(searchQuerySchema)) q: z.infer<typeof searchQuerySchema>) {
    return this.catalog.search(q);
  }
}
