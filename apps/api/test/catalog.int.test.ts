import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});

describe('public catalog search', () => {
  it('finds published listings by full text, HS code and with typos (trigram)', async () => {
    const http = request(t.app.getHttpServer());
    const exact = await http.get('/api/v1/catalog/search?q=towels').expect(200);
    expect(exact.body.data.map((r: { name: string }) => r.name)).toContain('[Demo] Organic cotton bath towels');

    const fuzzy = await http.get('/api/v1/catalog/search?q=cotten%20towl').expect(200);
    expect(fuzzy.body.data.length).toBeGreaterThan(0);

    const hs = await http.get('/api/v1/catalog/search?hsCode=6302').expect(200);
    expect(hs.body.data.length).toBe(2);
    expect(hs.body.data[0].supplier.verificationStatus).toBe('UNVERIFIED');
  });

  it('never returns draft listings and treats injection attempts as plain text', async () => {
    const { PrismaService } = await import('../src/infra/prisma.service.js');
    const prisma = t.app.get(PrismaService).client;
    await prisma.product.updateMany({ where: { slug: 'demo-jacquard-bedsheets' }, data: { status: 'DRAFT' } });
    const http = request(t.app.getHttpServer());
    const res = await http.get('/api/v1/catalog/search?q=jacquard').expect(200);
    expect(res.body.data).toHaveLength(0);
    const inj = await http.get(`/api/v1/catalog/search?q=${encodeURIComponent("'; DROP TABLE products; --")}`).expect(200);
    expect(Array.isArray(inj.body.data)).toBe(true);
    expect(await prisma.product.count()).toBeGreaterThan(0);
    await prisma.product.updateMany({ where: { slug: 'demo-jacquard-bedsheets' }, data: { status: 'PUBLISHED' } });
  });

  it('lists categories publicly', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/catalog/categories').expect(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(10);
  });
});
