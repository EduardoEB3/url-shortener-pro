import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { UrlService } from '../../src/services/url.service';
import { urlModel } from '../../src/models/url.model';
import { redisClient } from '../../src/config/redis';

describe('UrlService.getOriginalUrl', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('cache hit', () => {
    it('returns the cached url and increments clicks atomically', async () => {
      mock.method(redisClient, 'get', async () => 'https://example.com');
      const exec = mock.fn(async () => ({}));
      const updateOne = mock.method(urlModel, 'updateOne', () => ({ exec }));

      const result = await UrlService.getOriginalUrl('abc123');

      assert.equal(result, 'https://example.com');
      assert.deepEqual(updateOne.mock.calls[0].arguments, [
        { shortCode: 'abc123' },
        { $inc: { clicks: 1 } },
      ]);
    });

    it('does not fail or reject unhandled when the click update fails', async () => {
      mock.method(redisClient, 'get', async () => 'https://example.com');
      mock.method(console, 'error', () => {});
      mock.method(urlModel, 'updateOne', () => ({
        exec: async () => {
          throw new Error('mongo down');
        },
      }));

      const result = await UrlService.getOriginalUrl('abc123');

      // let the fire-and-forget promise settle; an unhandled rejection
      // would fail the test run
      await new Promise((resolve) => setImmediate(resolve));

      assert.equal(result, 'https://example.com');
    });
  });

  describe('cache miss', () => {
    it('increments clicks atomically, caches the url and returns it', async () => {
      mock.method(redisClient, 'get', async () => null);
      const set = mock.method(redisClient, 'set', async () => 'OK');
      const findOneAndUpdate = mock.method(
        urlModel,
        'findOneAndUpdate',
        async () => ({ originalUrl: 'https://example.com' }),
      );
      const findOne = mock.method(urlModel, 'findOne', async () => {
        throw new Error('findOne + save is not atomic');
      });

      const result = await UrlService.getOriginalUrl('abc123');

      assert.equal(result, 'https://example.com');
      assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
        shortCode: 'abc123',
      });
      assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
        $inc: { clicks: 1 },
      });
      assert.equal(findOne.mock.callCount(), 0);
      assert.equal(set.mock.calls[0].arguments[0], 'abc123');
      assert.equal(set.mock.calls[0].arguments[1], 'https://example.com');
    });

    it('returns null and does not cache when the short code does not exist', async () => {
      mock.method(redisClient, 'get', async () => null);
      const set = mock.method(redisClient, 'set', async () => 'OK');
      mock.method(urlModel, 'findOneAndUpdate', async () => null);

      const result = await UrlService.getOriginalUrl('missing');

      assert.equal(result, null);
      assert.equal(set.mock.callCount(), 0);
    });
  });
});
