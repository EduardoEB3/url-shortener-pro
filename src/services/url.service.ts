import { nanoid } from 'nanoid';
import { urlModel } from '../models/url.model.js';
import { IUrl } from '../shared/interfaces/url.interface.js';
import { redisClient } from '../config/redis.js';

const MAX_SHORT_CODE_ATTEMPTS = 5;
const MONGO_DUPLICATE_KEY_ERROR = 11000;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: number }).code === MONGO_DUPLICATE_KEY_ERROR;

export class UrlService {
  static async createShortUrl(originalUrl: string): Promise<IUrl> {
    for (let attempt = 1; attempt <= MAX_SHORT_CODE_ATTEMPTS; attempt++) {
      const newUrl = new urlModel({
        originalUrl,
        shortCode: nanoid(6),
      });

      try {
        return await newUrl.save();
      } catch (error) {
        // Only a short-code collision is worth retrying with a new code
        if (
          !isDuplicateKeyError(error) ||
          attempt === MAX_SHORT_CODE_ATTEMPTS
        ) {
          throw error;
        }
      }
    }

    // Unreachable: the loop either returns or throws
    throw new Error('Could not generate a unique short code');
  }

  static async getOriginalUrl(shortCode: string): Promise<string | null> {
    const cachedUrl = await redisClient.get(shortCode);

    if (cachedUrl) {
      console.log('🚀 Cache Hit: Serving from Redis');
      urlModel
        .updateOne({ shortCode }, { $inc: { clicks: 1 } })
        .exec()
        .catch((error) =>
          console.error('❌ Failed to increment clicks:', error),
        );

      return cachedUrl;
    }

    console.log('🐢 Cache Miss: Searching in MongoDB');
    // Atomic increment: avoids the read-modify-write race of findOne + save
    const urlDoc = await urlModel.findOneAndUpdate(
      { shortCode },
      { $inc: { clicks: 1 } },
    );

    if (urlDoc) {
      console.log('🚀 MongoDB Hit: Serving from MongoDB');
      await redisClient.set(shortCode, urlDoc.originalUrl, {
        expiration: {
          type: 'EX',
          value: parseInt(process.env.REDIS_EXPIRATION as string, 10) || 86400,
        },
      });

      return urlDoc.originalUrl;
    }

    return null;
  }
}
