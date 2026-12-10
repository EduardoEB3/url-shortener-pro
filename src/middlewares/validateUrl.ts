import { Request, Response, NextFunction } from 'express';

const MAX_URL_LENGTH = 2048;

const isPrivateIPv4 = (host: string): boolean => {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (!match) return false;

  const a = Number(match[1]);
  const b = Number(match[2]);

  return (
    a === 0 || // "this" network / 0.0.0.0
    a === 10 || // private
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) // private
  );
};

const isPrivateIPv6 = (host: string): boolean => {
  if (host === '::' || host === '::1') return true;
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return true; // fc00::/7 unique local
  if (/^fe[89ab][0-9a-f]:/.test(host)) return true; // fe80::/10 link-local

  // IPv4-mapped (WHATWG URL normalizes ::ffff:127.0.0.1 to ::ffff:7f00:1)
  const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return isPrivateIPv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }

  return false;
};

const isInternalHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    isPrivateIPv4(host) ||
    isPrivateIPv6(host)
  );
};

const isValidUrl = (value: unknown): boolean => {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) return false;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  return (
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    !parsed.username &&
    !parsed.password &&
    !isInternalHost(parsed.hostname)
  );
};

export const validateUrl = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // Express 5 leaves req.body undefined when no JSON body was sent
  const url = req.body?.url;

  if (!isValidUrl(url)) {
    return res.status(400).json({
      error:
        'Invalid URL. Please provide a public http:// or https:// URL without credentials',
    });
  }

  next();
};
