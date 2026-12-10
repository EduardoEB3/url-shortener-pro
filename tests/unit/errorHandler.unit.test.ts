import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import app from '../../src/app';
import { errorHandler } from '../../src/middlewares/errorHandler';

afterEach(() => {
  mock.restoreAll();
});

describe('errorHandler through the real app', () => {
  it('returns 400 {error} for malformed JSON', async () => {
    mock.method(console, 'error', () => {});

    const response = await request(app)
      .post('/url/create')
      .set('Content-Type', 'application/json')
      .send('{bad json');

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, { error: 'Invalid JSON body' });
  });

  it('returns 413 {error} for an oversized body', async () => {
    mock.method(console, 'error', () => {});

    const response = await request(app)
      .post('/url/create')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ url: 'x'.repeat(200_000) }));

    assert.equal(response.status, 413);
    assert.deepEqual(response.body, { error: 'Payload too large' });
  });
});

describe('errorHandler with unexpected errors', () => {
  const buildApp = (error: unknown) => {
    const testApp = express();
    testApp.get('/boom', () => {
      throw error;
    });
    testApp.use(errorHandler);
    return testApp;
  };

  it('returns 500 with a generic message and does not leak the error', async () => {
    const logged = mock.method(console, 'error', () => {});

    const response = await request(
      buildApp(new Error('db password is hunter2')),
    ).get('/boom');

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Internal Server Error' });
    assert.equal(logged.mock.callCount(), 1);
  });

  it('handles non-Error values', async () => {
    mock.method(console, 'error', () => {});

    const response = await request(buildApp('a string')).get('/boom');

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Internal Server Error' });
  });
});
