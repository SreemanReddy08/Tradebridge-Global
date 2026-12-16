'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Building2, ShoppingCart, Store } from 'lucide-react';
import { BUSINESS_TYPES, type BusinessType, type LoginResult, type OrganizationCapability } from '@tradebridge/types';
import { registerSchema, type RegisterInput } from '@tradebridge/validation';
import { Button } from '@tradebridge/ui/components/button';
import { Field, Input, Select } from '@tradebridge/ui/components/input';
import { cn } from '@tradebridge/ui/lib/cn';
import { AuthShell, FormError } from '@/components/auth/auth-shell';
import { api, ApiError } from '@/lib/api';

const COUNTRIES = [
  ['IN', 'India'], ['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['DE', 'Germany'], ['FR', 'France'], ['NL', 'Netherlands'],
  ['IT', 'Italy'], ['ES', 'Spain'], ['AE', 'United Arab Emirates'], ['SA', 'Saudi Arabia'], ['AU', 'Australia'], ['SG', 'Singapore'], ['JP', 'Japan'],
  ['ZA', 'South Africa'], ['KE', 'Kenya'], ['NG', 'Nigeria'],
] as const;

const TYPE_LABELS: Record<BusinessType, string> = {
  INTERNATIONAL_BUYER: 'Importer / international buyer', MANUFACTURER: 'Manufacturer', EXPORTER: 'Exporter', WHOLESALER: 'Wholesaler', TRADER: 'Trading company', SERVICE_PROVIDER: 'Trade service provider',
};

const ROLES: { key: 'buyer' | 'seller' | 'both'; caps: OrganizationCapability[]; title: string; body: string; icon: typeof Store }[] = [
  { key: 'buyer', caps: ['BUYER'], title: 'Buy', body: 'Source products from Indian suppliers', icon: ShoppingCart },
  { key: 'seller', caps: ['SELLER'], title: 'Sell', body: 'Reach international buyers', icon: Store },
  { key: 'both', caps: ['BUYER', 'SELLER'], title: 'Both', body: 'Buy and sell on one account', icon: Building2 },
];

export function RegisterForm() {
  const router = useRouter();
  const intent = useSearchParams().get('intent');
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState<string | null>(null);
  const initialCaps: OrganizationCapability[] = intent === 'seller' ? ['SELLER'] : ['BUYER'];
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      fullName: '', email: '', password: '', acceptTerms: undefined as unknown as true,
      organization: { legalName: '', countryCode: intent === 'seller' ? 'IN' : 'US', capabilities: initialCaps, businessTypes: intent === 'seller' ? ['MANUFACTURER'] : ['INTERNATIONAL_BUYER'] },
    },
  });
  const { errors, isSubmitting } = form.formState;
  const caps = form.watch('organization.capabilities');
  const types = form.watch('organization.businessTypes');
  const selectedRole = ROLES.find((r) => r.caps.length === caps.length && r.caps.every((c) => caps.includes(c)))?.key;

  const next = async () => {
    if (await form.trigger(['fullName', 'email', 'password'])) setStep(2);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await api<LoginResult>('/auth/register', { method: 'POST', body: values });
      router.push('/dashboard?welcome=1');
    } catch (e) {
      setError(e instanceof ApiError ? (e.code === 'VALIDATION_FAILED' ? 'Please check the highlighted fields.' : e.message) : 'Registration failed');
    }
  });

  return (
    <AuthShell
      title={step === 1 ? 'Create your account' : 'Tell us about your business'}
      subtitle={step === 1 ? 'Step 1 of 2: your personal sign-in details.' : 'Step 2 of 2: your organisation. You can invite your team afterwards.'}
      footer={<>Already have an account? <Link href="/login" className="font-medium text-accent hover:underline">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <FormError message={error} />
        {step === 1 ? (
          <>
            <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
              <Input id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} {...form.register('fullName')} />
            </Field>
            <Field label="Work email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register('email')} />
            </Field>
            <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 12 characters. A passphrase works well.">
              <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...form.register('password')} />
            </Field>
            <Button type="button" size="lg" onClick={next}>Continue</Button>
          </>
        ) : (
          <>
            <fieldset>
              <legend className="text-sm font-medium">I want to</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {ROLES.map(({ key, caps: c, title, body, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selectedRole === key}
                    onClick={() => form.setValue('organization.capabilities', c, { shouldValidate: true })}
                    className={cn('rounded-[var(--radius-lg)] border p-3 text-left transition', selectedRole === key ? 'border-accent bg-accent/5 ring-2 ring-accent/20' : 'border-border hover:bg-muted')}
                  >
                    <Icon className="size-4 text-accent" aria-hidden />
                    <span className="mt-2 block text-sm font-semibold">{title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{body}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <Field label="Registered business name" htmlFor="legalName" error={errors.organization?.legalName?.message}>
              <Input id="legalName" autoComplete="organization" aria-invalid={!!errors.organization?.legalName} {...form.register('organization.legalName')} />
            </Field>
            <Field label="Country of registration" htmlFor="countryCode" error={errors.organization?.countryCode?.message}>
              <Select id="countryCode" {...form.register('organization.countryCode')}>
                {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </Select>
            </Field>
            <fieldset>
              <legend className="text-sm font-medium">Business type</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {BUSINESS_TYPES.map((bt) => {
                  const on = types.includes(bt);
                  return (
                    <button key={bt} type="button" aria-pressed={on}
                      onClick={() => form.setValue('organization.businessTypes', on ? types.filter((x) => x !== bt) : [...types, bt], { shouldValidate: true })}
                      className={cn('rounded-full border px-3 py-1.5 text-xs font-medium transition', on ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted-foreground hover:bg-muted')}>
                      {TYPE_LABELS[bt]}
                    </button>
                  );
                })}
              </div>
              {errors.organization?.businessTypes && <p role="alert" className="mt-1.5 text-xs text-[var(--color-danger-500)]">Choose at least one business type</p>}
            </fieldset>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" {...form.register('acceptTerms')} />
              <span className="text-muted-foreground">I agree to the Terms of Service and Privacy Policy, and confirm I am authorised to register this business.</span>
            </label>
            {errors.acceptTerms && <p role="alert" className="-mt-3 text-xs text-[var(--color-danger-500)]">{errors.acceptTerms.message}</p>}
            <div className="grid grid-cols-[auto_1fr] gap-3">
              <Button type="button" variant="secondary" size="lg" onClick={() => setStep(1)}>Back</Button>
              <Button type="submit" size="lg" loading={isSubmitting}>Create account</Button>
            </div>
          </>
        )}
      </form>
    </AuthShell>
  );
}
