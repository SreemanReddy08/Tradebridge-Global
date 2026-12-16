import { type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { Errors } from '../errors.js';

/** Validates and strips input with the shared Zod schemas from @tradebridge/validation. */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw Errors.validation(result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
    }
    return result.data;
  }
}
