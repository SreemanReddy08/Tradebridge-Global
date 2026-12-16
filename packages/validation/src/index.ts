import { z } from 'zod';
import { BUSINESS_TYPES, COMPANY_SIZES, ORGANIZATION_CAPABILITIES } from '@tradebridge/types';

/** Shared request schemas: the same rules run in the browser (UX) and the API (enforcement). */

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid business email').max(254);

// NIST SP 800-63B: length over composition rules; block trivially weak values.
export const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(128, 'Use at most 128 characters')
  .refine((v) => !/^(.)\1+$/.test(v), 'Password is too weak');

export const countryCodeSchema = z.string().regex(/^[A-Z]{2}$/, 'Use an ISO 3166-1 alpha-2 country code');

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: passwordSchema,
    organization: z.object({
      legalName: z.string().trim().min(2).max(200),
      displayName: z.string().trim().min(2).max(120).optional(),
      countryCode: countryCodeSchema,
      capabilities: z.array(z.enum(ORGANIZATION_CAPABILITIES)).min(1, 'Choose buyer, seller or both'),
      businessTypes: z.array(z.enum(BUSINESS_TYPES)).min(1).max(6),
      companySize: z.enum(COMPANY_SIZES).optional(),
    }),
    acceptTerms: z.literal(true, { error: 'You must accept the terms' }),
  })
  .strict();
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();
export type LoginInput = z.infer<typeof loginSchema>;

export const totpCodeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');
export const mfaLoginSchema = z.object({ mfaTicket: z.string().min(20).max(200), code: totpCodeSchema }).strict();
export const mfaConfirmSchema = z.object({ code: totpCodeSchema }).strict();
export const reauthSchema = z.object({ password: z.string().min(1).max(128), code: totpCodeSchema.optional() }).strict();

export const updateOrganizationSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(5000).optional(),
    website: z.string().url().max(300).optional(),
    companySize: z.enum(COMPANY_SIZES).optional(),
    yearEstablished: z.number().int().min(1800).max(new Date().getFullYear()).optional(),
  })
  .strict();

export const createOrganizationSchema = registerSchema.shape.organization;

export const inviteMemberSchema = z.object({ email: emailSchema, roleKey: z.string().min(2).max(60) }).strict();
export const acceptInvitationSchema = z.object({ token: z.string().min(20).max(200) }).strict();
export const updateMemberRoleSchema = z.object({ roleKey: z.string().min(2).max(60) }).strict();

export const cursorQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const suspendSchema = z.object({ reason: z.string().trim().min(10).max(1000) }).strict();
