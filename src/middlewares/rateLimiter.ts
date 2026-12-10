import { rateLimit } from 'express-rate-limit';

interface RateLimiterOptions {
  windowMs: number;
  max: number;
}

export const createRateLimiter = ({ windowMs, max }: RateLimiterOptions) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
  });

// Creating links is the abuse-prone operation, so it gets a strict limit.
export const CREATE_URL_MAX = 10;
export const REDIRECT_MAX = 120;
const ONE_MINUTE = 60_000;

export const createUrlLimiter = createRateLimiter({
  windowMs: ONE_MINUTE,
  max: CREATE_URL_MAX,
});

export const redirectLimiter = createRateLimiter({
  windowMs: ONE_MINUTE,
  max: REDIRECT_MAX,
});
