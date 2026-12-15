import type { CookieOptions } from 'express';

export const REFRESH_COOKIE_NAME = 'seg_crm_refresh_token';
export const DEFAULT_REFRESH_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30d

export function buildRefreshCookieOptions(
  isProduction: boolean,
  maxAgeMs: number = DEFAULT_REFRESH_COOKIE_MAX_AGE_MS,
): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: maxAgeMs,
  };
}
