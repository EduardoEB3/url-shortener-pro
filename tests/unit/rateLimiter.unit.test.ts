import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createRateLimiter } from '../../src/middlewares/rateLimiter';

const buildApp = (max: number) => {
  const app = express();
  app.get(
    '/limited',
    createRateLimiter({ windowMs: 60_000, max }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );
  app.get('/free', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
};

describe('createRateLimiter', () => {
  it('allows requests up to the limit', async () => {
    const app = buildApp(2);

    assert.equal((await request(app).get('/limited')).status, 200);
    assert.equal((await request(app).get('/limited')).status, 200);
  });

  it('returns 429 with a JSON error once the limit is exceeded', async () => {
    const app = buildApp(2);

    await request(app).get('/limited');
    await request(app).get('/limited');
    const response = await request(app).get('/limited');

    assert.equal(response.status, 429);
    assert.deepEqual(response.body, {
      error: 'Too many requests, please try again later',
    });
  });

  it('exposes standard RateLimit headers', async () => {
    const response = await request(buildApp(5)).get('/limited');

    assert.ok(response.headers['ratelimit']);
    assert.equal(response.headers['x-ratelimit-limit'], undefined);
  });

  it('does not affect routes without the limiter', async () => {
    const app = buildApp(1);

    await request(app).get('/limited');
    await request(app).get('/limited');

    assert.equal((await request(app).get('/free')).status, 200);
  });
});
