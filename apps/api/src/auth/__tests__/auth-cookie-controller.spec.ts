import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthController } from '../auth.controller';
import { REFRESH_COOKIE_NAME } from '../cookie.config';

describe('AuthController - HttpOnly Refresh Cookie & CSRF Origin (SEC-02 Step 2)', () => {
  const mockAuthService: any = {
    login: async () => ({
      user: { id: 'u1', email: 'a@seg.edu' },
      tokens: {
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    }),
    refreshTokens: async () => ({
      accessToken: 'acc-2',
      refreshToken: 'ref-2',
      tokenType: 'Bearer',
      expiresIn: 900,
    }),
    logout: async () => ({ success: true, message: 'Logged out' }),
  };

  const controller = new AuthController(mockAuthService, {} as any);

  it('sets HttpOnly refresh cookie on login', async () => {
    let setCookieName = '';
    let setCookieVal = '';
    let setCookieOpts: any = null;
    const res: any = {
      cookie: (name: string, val: string, opts: any) => {
        setCookieName = name;
        setCookieVal = val;
        setCookieOpts = opts;
      },
    };
    const out: any = await controller.login({ email: 'a@seg.edu', password: 'pw' } as any, { headers: {} } as any, res);
    assert.equal(setCookieName, REFRESH_COOKIE_NAME);
    assert.equal(setCookieVal, 'ref-1');
    assert.equal(setCookieOpts.httpOnly, true);
    assert.equal(setCookieOpts.path, '/api/v1/auth');
    assert.equal(out.tokens.refreshToken, undefined);
  });

  it('rotates HttpOnly cookie on refresh when Origin is trusted and omits refreshToken from JSON', async () => {
    let rotatedVal = '';
    const res: any = {
      cookie: (_name: string, val: string) => {
        rotatedVal = val;
      },
    };
    const req: any = {
      cookies: { [REFRESH_COOKIE_NAME]: 'ref-1' },
      headers: { origin: 'http://localhost:3000' },
    };
    const tokens: any = await controller.refresh({} as any, req, res);
    assert.equal(tokens.accessToken, 'acc-2');
    assert.equal(tokens.refreshToken, undefined);
    assert.equal(rotatedVal, 'ref-2');
  });

  it('rejects refresh with untrusted or missing Origin', async () => {
    const req: any = {
      cookies: { [REFRESH_COOKIE_NAME]: 'ref-1' },
      headers: { origin: 'https://evil.example.com' },
    };
    await assert.rejects(
      () => controller.refresh({} as any, req, { cookie: () => {} } as any),
      ForbiddenException,
    );
  });

  it('rejects refresh when cookie is missing even if body has refreshToken', async () => {
    await assert.rejects(
      () =>
        controller.refresh(
          { refreshToken: 'body-fallback' } as any,
          { cookies: {}, headers: { origin: 'http://localhost:3000' } } as any,
          { cookie: () => {} } as any,
        ),
      UnauthorizedException,
    );
  });

  it('clears HttpOnly cookie on logout', async () => {
    let clearedName = '';
    const res: any = {
      clearCookie: (name: string) => {
        clearedName = name;
      },
    };
    const req: any = {
      cookies: { [REFRESH_COOKIE_NAME]: 'ref-1' },
      headers: { origin: 'http://localhost:3000' },
    };
    const out = await controller.logout({} as any, req, res);
    assert.equal(out.success, true);
    assert.equal(clearedName, REFRESH_COOKIE_NAME);
  });

  it('returns safe authenticated user profile on GET /auth/me', () => {
    const me = controller.getMe({
      userId: 'u-1',
      email: 'admin@seg.edu',
      fullName: 'Admin User',
      roles: ['ADMIN'],
      permissions: ['users:read'],
    } as any);
    assert.equal(me.id, 'u-1');
    assert.equal(me.email, 'admin@seg.edu');
    assert.equal(me.role.code, 'ADMIN');
    assert.deepEqual(me.permissions, ['users:read']);
  });
});
