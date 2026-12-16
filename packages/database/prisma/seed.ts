/**
 * Development seed. Idempotent: safe to run repeatedly.
 * All demo organizations and products are prefixed "[Demo]" and flagged in metadata so
 * they can never be mistaken for real businesses. No tariff rates are seeded: those must
 * come from authoritative sources (see documentation/trade-intelligence.md).
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import {
  ORG_PERMISSIONS, PLATFORM_PERMISSIONS, ORG_ROLE_PERMISSIONS, PLATFORM_ROLE_PERMISSIONS, ORG_ROLE_RANK,
  type OrgRoleKey, type PlatformRoleKey,
} from '@tradebridge/security';
import { hashPassword } from '@tradebridge/security/server';
import { createPrismaClient, RoleScope } from '../src/index.js';

const prisma = createPrismaClient({ connectionString: process.env.DATABASE_URL! });

const CURRENCIES = [
  ['USD', 'US Dollar', '$', 2], ['INR', 'Indian Rupee', '₹', 2], ['EUR', 'Euro', '€', 2], ['GBP', 'Pound Sterling', '£', 2],
  ['AED', 'UAE Dirham', 'د.إ', 2], ['AUD', 'Australian Dollar', 'A$', 2], ['CAD', 'Canadian Dollar', 'C$', 2],
  ['SGD', 'Singapore Dollar', 'S$', 2], ['JPY', 'Japanese Yen', '¥', 0], ['SAR', 'Saudi Riyal', '﷼', 2],
  ['ZAR', 'South African Rand', 'R', 2], ['KES', 'Kenyan Shilling', 'KSh', 2], ['NGN', 'Nigerian Naira', '₦', 2],
] as const;

const COUNTRIES = [
  ['IN', 'India', 'Asia', 'INR'], ['US', 'United States', 'North America', 'USD'], ['CA', 'Canada', 'North America', 'CAD'],
  ['GB', 'United Kingdom', 'Europe', 'GBP'], ['DE', 'Germany', 'Europe', 'EUR'], ['FR', 'France', 'Europe', 'EUR'],
  ['NL', 'Netherlands', 'Europe', 'EUR'], ['IT', 'Italy', 'Europe', 'EUR'], ['ES', 'Spain', 'Europe', 'EUR'],
  ['AE', 'United Arab Emirates', 'Middle East', 'AED'], ['SA', 'Saudi Arabia', 'Middle East', 'SAR'],
  ['AU', 'Australia', 'Oceania', 'AUD'], ['SG', 'Singapore', 'Asia', 'SGD'], ['JP', 'Japan', 'Asia', 'JPY'],
  ['ZA', 'South Africa', 'Africa', 'ZAR'], ['KE', 'Kenya', 'Africa', 'KES'], ['NG', 'Nigeria', 'Africa', 'NGN'],
] as const;

const CATEGORIES = [
  ['textiles-apparel', 'Textiles & Apparel', '61'], ['home-textiles', 'Home Textiles', '63'],
  ['engineering-goods', 'Engineering Goods', '84'], ['auto-components', 'Auto Components', '87'],
  ['pharmaceuticals', 'Pharmaceuticals', '30'], ['chemicals', 'Chemicals', '29'],
  ['gems-jewellery', 'Gems & Jewellery', '71'], ['leather-footwear', 'Leather & Footwear', '64'],
  ['agri-food', 'Agriculture & Processed Food', '20'], ['spices', 'Spices', '09'],
  ['electronics', 'Electronics & Components', '85'], ['handicrafts', 'Handicrafts & Home Decor', '44'],
  ['plastics-packaging', 'Plastics & Packaging', '39'], ['steel-metals', 'Steel & Metal Products', '73'],
] as const;

const CERTIFICATIONS = [
  ['ISO9001', 'ISO 9001 Quality Management', 'ISO'], ['ISO14001', 'ISO 14001 Environmental Management', 'ISO'],
  ['GOTS', 'Global Organic Textile Standard', 'GOTS'], ['OEKO_TEX_100', 'OEKO-TEX Standard 100', 'OEKO-TEX'],
  ['BIS', 'Bureau of Indian Standards', 'BIS'], ['FSSAI', 'FSSAI Food Safety Licence', 'FSSAI'],
  ['CE', 'CE Marking', 'EU'], ['US_FDA_REG', 'US FDA Facility Registration', 'US FDA'],
  ['WHO_GMP', 'WHO-GMP', 'CDSCO'], ['SA8000', 'SA8000 Social Accountability', 'SAI'],
] as const;

const ROLE_NAMES: Record<string, string> = {
  owner: 'Owner', admin: 'Administrator', procurement_manager: 'Procurement manager', sales_manager: 'Sales manager',
  member: 'Team member', viewer: 'Viewer', super_admin: 'Super administrator', verification_officer: 'Verification officer',
  compliance_officer: 'Compliance officer', support_officer: 'Customer support officer',
};

async function upsertRole(key: string, scope: RoleScope, rank: number, permissions: readonly string[]) {
  const existing = await prisma.role.findFirst({ where: { key, scope, organizationId: null } });
  const role = existing
    ? await prisma.role.update({ where: { id: existing.id }, data: { name: ROLE_NAMES[key] ?? key, rank } })
    : await prisma.role.create({ data: { key, scope, rank, isSystem: true, name: ROLE_NAMES[key] ?? key } });
  const perms = await prisma.permission.findMany({ where: { key: { in: [...permissions] } } });
  await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
  await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
  return role;
}

async function main() {
  for (const [code, name, symbol, minorUnit] of CURRENCIES) {
    await prisma.currency.upsert({ where: { code }, create: { code, name, symbol, minorUnit }, update: { name, symbol, minorUnit } });
  }
  for (const [code, name, region, currencyCode] of COUNTRIES) {
    await prisma.country.upsert({ where: { code }, create: { code, name, region, currencyCode }, update: { name, region, currencyCode } });
  }
  for (const key of ORG_PERMISSIONS) {
    await prisma.permission.upsert({ where: { key }, create: { key, scope: RoleScope.ORGANIZATION }, update: {} });
  }
  for (const key of PLATFORM_PERMISSIONS) {
    await prisma.permission.upsert({ where: { key }, create: { key, scope: RoleScope.PLATFORM }, update: {} });
  }
  const orgRoles = new Map<string, string>();
  for (const [key, perms] of Object.entries(ORG_ROLE_PERMISSIONS)) {
    const r = await upsertRole(key, RoleScope.ORGANIZATION, ORG_ROLE_RANK[key as OrgRoleKey], perms);
    orgRoles.set(key, r.id);
  }
  const platformRoles = new Map<string, string>();
  for (const [key, perms] of Object.entries(PLATFORM_ROLE_PERMISSIONS)) {
    const r = await upsertRole(key, RoleScope.PLATFORM, 0, perms);
    platformRoles.set(key as PlatformRoleKey, r.id);
  }
  for (const [i, [slug, name, hsChapter]] of CATEGORIES.entries()) {
    await prisma.category.upsert({ where: { slug }, create: { slug, name, hsChapter, position: i }, update: { name, hsChapter, position: i } });
  }
  for (const [code, name, issuingBody] of CERTIFICATIONS) {
    await prisma.certification.upsert({ where: { code }, create: { code, name, issuingBody }, update: { name, issuingBody } });
  }
  const flags = [
    ['marketplace.search', 'Supplier and product discovery', true],
    ['rfq.public', 'Public RFQ marketplace', false],
    ['messaging.realtime', 'WebSocket messaging', false],
    ['trade.landed_cost', 'Landed-cost estimator', false],
    ['billing.subscriptions', 'Paid subscriptions', false],
  ] as const;
  for (const [key, description, enabled] of flags) {
    await prisma.featureFlag.upsert({ where: { key }, create: { key, description, enabled }, update: { description } });
  }

  // ── Demo accounts (development only) ──
  if (process.env.NODE_ENV === 'production') return;
  let password = process.env.SEED_DEMO_PASSWORD;
  if (!password) {
    password = randomBytes(12).toString('base64url');
    console.log(`SEED_DEMO_PASSWORD not set. Generated demo password for this run: ${password}`);
  }
  const passwordHash = await hashPassword(password);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.tradebridge.local' },
    create: { email: 'admin@demo.tradebridge.local', fullName: 'Demo Platform Admin', passwordHash, emailVerifiedAt: new Date() },
    update: { passwordHash },
  });
  await prisma.platformRoleAssignment.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: platformRoles.get('super_admin')! } },
    create: { userId: admin.id, roleId: platformRoles.get('super_admin')! },
    update: {},
  });

  const demoOrgs = [
    { email: 'buyer@demo.tradebridge.local', name: 'Demo Buyer', slug: 'demo-atlantic-sourcing', legal: '[Demo] Atlantic Sourcing LLC', country: 'US', caps: ['BUYER'], types: ['INTERNATIONAL_BUYER'] },
    { email: 'seller@demo.tradebridge.local', name: 'Demo Seller', slug: 'demo-deccan-textiles', legal: '[Demo] Deccan Textiles Pvt Ltd', country: 'IN', caps: ['SELLER'], types: ['MANUFACTURER', 'EXPORTER'] },
  ] as const;
  for (const d of demoOrgs) {
    const user = await prisma.user.upsert({
      where: { email: d.email },
      create: { email: d.email, fullName: d.name, passwordHash, emailVerifiedAt: new Date() },
      update: { passwordHash },
    });
    const org = await prisma.organization.upsert({
      where: { slug: d.slug },
      create: {
        slug: d.slug, legalName: d.legal, displayName: d.legal.replace('[Demo] ', '[Demo] '), countryCode: d.country,
        capabilities: [...d.caps], businessTypes: [...d.types],
        businessProfile: { create: { description: 'Demonstration organization for local development. Not a real business.' } },
      },
      update: {},
    });
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
      create: { organizationId: org.id, userId: user.id, roleId: orgRoles.get('owner')! },
      update: {},
    });
    if (d.caps.includes('SELLER' as never)) {
      await prisma.sellerProfile.upsert({ where: { organizationId: org.id }, create: { organizationId: org.id, exportDestinations: ['US', 'GB', 'AE'] }, update: {} });
      const cat = await prisma.category.findUniqueOrThrow({ where: { slug: 'home-textiles' } });
      const products = [
        { slug: 'demo-organic-cotton-towels', name: '[Demo] Organic cotton bath towels', hs: '630260', moq: '500', min: 450n, max: 900n },
        { slug: 'demo-jacquard-bedsheets', name: '[Demo] Jacquard cotton bed sheets', hs: '630231', moq: '300', min: 1200n, max: 2400n },
      ];
      for (const p of products) {
        await prisma.product.upsert({
          where: { organizationId_slug: { organizationId: org.id, slug: p.slug } },
          create: {
            organizationId: org.id, categoryId: cat.id, slug: p.slug, name: p.name, hsCode: p.hs, moq: p.moq, moqUnit: 'pieces',
            description: 'Demonstration listing for local development. Specifications and prices are illustrative only.',
            priceMinMinor: p.min, priceMaxMinor: p.max, currencyCode: 'USD', leadTimeDaysMin: 30, leadTimeDaysMax: 45,
            originRegion: 'Telangana', originCity: 'Hyderabad', status: 'PUBLISHED', publishedAt: new Date(), eligibleCountries: ['US', 'GB'],
          },
          update: { status: 'PUBLISHED' },
        });
      }
    } else {
      await prisma.buyerProfile.upsert({ where: { organizationId: org.id }, create: { organizationId: org.id, destinationCountries: ['US'] }, update: {} });
    }
  }
  console.log('Seed complete. Demo users: admin@ / buyer@ / seller@demo.tradebridge.local');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
