import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  REFRESH_COOKIE_NAME,
  DEFAULT_REFRESH_COOKIE_MAX_AGE_MS,
  buildRefreshCookieOptions,
} from '../cookie.config';

describe('Refresh Cookie Configuration (SEC-02 Step 1)', () => {
  it('sets httpOnly, sameSite=lax, path=/api/v1/auth, and secure=true in production', () => {
    const opts = buildRefreshCookieOptions(true);
    assert.equal(REFRESH_COOKIE_NAME, 'seg_crm_refresh_token');
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.secure, true);
    assert.equal(opts.sameSite, 'lax');
    assert.equal(opts.path, '/api/v1/auth');
    assert.equal(opts.maxAge, DEFAULT_REFRESH_COOKIE_MAX_AGE_MS);
    assert.equal(opts.domain, undefined);
  });

  it('sets secure=false in non-production environments', () => {
    const opts = buildRefreshCookieOptions(false);
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.secure, false);
    assert.equal(opts.sameSite, 'lax');
    assert.equal(opts.path, '/api/v1/auth');
  });
});
