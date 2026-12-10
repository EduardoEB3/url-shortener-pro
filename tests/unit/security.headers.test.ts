import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../../src/app';
import { CREATE_URL_MAX } from '../../src/middlewares/rateLimiter';

describe('security headers (helmet)', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const response = await request(app).get('/health');

    assert.equal(response.status, 200);
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
    assert.ok(response.headers['content-security-policy']);
    assert.equal(response.headers['x-powered-by'], undefined);
  });
});

describe('rate limiting wiring', () => {
  it('limits POST /url/create per client', async () => {
    // invalid bodies are rejected with 400 but still count against the limit
    for (let i = 0; i < CREATE_URL_MAX; i++) {
      const response = await request(app).post('/url/create').send({});
      assert.equal(response.status, 400);
    }

    const limited = await request(app).post('/url/create').send({});

    assert.equal(limited.status, 429);
  });

  it('does not rate limit /health', async () => {
    for (let i = 0; i < 5; i++) {
      assert.equal((await request(app).get('/health')).status, 200);
    }
  });
});
