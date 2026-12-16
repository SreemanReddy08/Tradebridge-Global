import type { CookieOptions, Response } from 'express';
import type { Env } from '../../config/env.js';

/**
 * Cookie policy
 *  - access token: HttpOnly, SameSite=Lax, path=/, short-lived
 *  - refresh token: HttpOnly, SameSite=Strict, path limited to the auth routes
 *  - CSRF token: readable by JS (double-submit), SameSite=Strict
 * With COOKIE_SECURE the __Host- prefix pins cookies to the exact origin over HTTPS.
 */
export function cookieNames(env: Env) {
  const p = env.COOKIE_SECURE ? '__Host-' : '';
  return { access: `${p}tb_at`, refresh: env.COOKIE_SECURE ? '__Secure-tb_rt' : 'tb_rt', csrf: `${p}tb_csrf` };
}

export const REFRESH_COOKIE_PATH = '/api/v1/auth';

function base(env: Env): CookieOptions {
  return { secure: env.COOKIE_SECURE, path: '/' };
}

export function setSessionCookies(res: Response, env: Env, accessToken: string, refreshToken: string, refreshExpires: Date): void {
  const n = cookieNames(env);
  res.cookie(n.access, accessToken, { ...base(env), httpOnly: true, sameSite: 'lax', maxAge: env.ACCESS_TOKEN_TTL_SECONDS * 1000 });
  res.cookie(n.refresh, refreshToken, { ...base(env), httpOnly: true, sameSite: 'strict', path: REFRESH_COOKIE_PATH, expires: refreshExpires });
}

export function clearSessionCookies(res: Response, env: Env): void {
  const n = cookieNames(env);
  res.clearCookie(n.access, { ...base(env), httpOnly: true, sameSite: 'lax' });
  res.clearCookie(n.refresh, { ...base(env), httpOnly: true, sameSite: 'strict', path: REFRESH_COOKIE_PATH });
}

export function setCsrfCookie(res: Response, env: Env, token: string): void {
  res.cookie(cookieNames(env).csrf, token, { ...base(env), httpOnly: false, sameSite: 'strict', maxAge: 12 * 3600 * 1000 });
}
