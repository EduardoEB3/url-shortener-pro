import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Request, Response } from 'express';
import { validateUrl } from '../../src/middlewares/validateUrl';

const run = (url: unknown) => {
  const json = mock.fn();
  const res = { status: mock.fn(() => ({ json })) } as unknown as Response;
  const next = mock.fn();

  validateUrl({ body: { url } } as Request, res, next);

  return {
    next,
    status: (res.status as ReturnType<typeof mock.fn>).mock,
    json: json.mock,
  };
};

const accepted = [
  'https://www.google.com',
  'http://example.com/path?q=1#hash',
  'https://sub.example.co.uk:8443/a/b',
  'https://8.8.8.8/dns',
  'https://example.com/?redirect=http://localhost',
];

const rejected: [string, unknown][] = [
  ['missing url', undefined],
  ['empty string', ''],
  ['non-string value', { toString: () => 'https://example.com' }],
  ['array value', ['https://example.com']],
  ['no scheme', 'example.com'],
  ['ftp scheme', 'ftp://example.com/file'],
  ['javascript scheme', 'javascript:alert(1)'],
  ['data scheme', 'data:text/html,<script>alert(1)</script>'],
  ['file scheme', 'file:///etc/passwd'],
  ['whitespace inside', 'https://exa mple.com'],
  ['credentials in url', 'https://user:pass@example.com'],
  ['username only', 'https://user@example.com'],
  ['localhost', 'http://localhost:3000'],
  ['subdomain of localhost', 'http://app.localhost'],
  ['loopback IPv4', 'http://127.0.0.1/admin'],
  ['loopback range', 'http://127.1.2.3'],
  ['decimal IP loopback', 'http://2130706433'],
  ['hex IP loopback', 'http://0x7f000001'],
  ['unspecified address', 'http://0.0.0.0'],
  ['private 10/8', 'http://10.0.0.5'],
  ['private 172.16/12', 'http://172.16.0.1'],
  ['private 192.168/16', 'http://192.168.1.1'],
  ['link-local / cloud metadata', 'http://169.254.169.254/latest/meta-data'],
  ['IPv6 loopback', 'http://[::1]/'],
  ['IPv6 unique local', 'http://[fd00::1]/'],
  ['IPv6 link-local', 'http://[fe80::1]/'],
  ['IPv4-mapped IPv6 loopback', 'http://[::ffff:127.0.0.1]/'],
  ['url longer than 2048 chars', `https://example.com/${'a'.repeat(2048)}`],
];

describe('validateUrl middleware', () => {
  for (const url of accepted) {
    it(`accepts ${url}`, () => {
      const { next, status } = run(url);

      assert.equal(next.mock.callCount(), 1);
      assert.equal(status.callCount(), 0);
    });
  }

  for (const [name, url] of rejected) {
    it(`rejects ${name}`, () => {
      const { next, status, json } = run(url);

      assert.equal(next.mock.callCount(), 0);
      assert.equal(status.calls[0].arguments[0], 400);
      assert.match(json.calls[0].arguments[0].error, /Invalid URL/);
    });
  }
});

describe('validateUrl middleware without a parsed body', () => {
  // Express 5 leaves req.body undefined when no JSON body was sent
  it('rejects with 400 instead of throwing when req.body is undefined', () => {
    const json = mock.fn();
    const res = { status: mock.fn(() => ({ json })) } as unknown as Response;
    const next = mock.fn();

    validateUrl({ body: undefined } as Request, res, next);

    assert.equal(next.mock.callCount(), 0);
    assert.equal(
      (res.status as ReturnType<typeof mock.fn>).mock.calls[0].arguments[0],
      400,
    );
    assert.match(json.mock.calls[0].arguments[0].error, /Invalid URL/);
  });
});
