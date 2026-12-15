import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { TestAccessController } from '../test-access.controller';

describe('AppModule - SEC-01 TestAccessController Registration', () => {
  it('excludes TestAccessController when NODE_ENV is production', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      // Clear module cache so AppModule re-evaluates controllers
      const modPath = require.resolve('../app.module');
      delete require.cache[modPath];
      const { AppModule } = await import('../app.module');
      const controllers: any[] =
        Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AppModule) || [];
      assert.equal(controllers.includes(TestAccessController), false);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('includes TestAccessController in non-production environments', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const modPath = require.resolve('../app.module');
      delete require.cache[modPath];
      const { AppModule } = await import('../app.module');
      const controllers: any[] =
        Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AppModule) || [];
      assert.equal(controllers.includes(TestAccessController), true);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });
});
