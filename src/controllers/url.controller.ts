import { Request, Response } from 'express';
import { UrlService } from '../services/url.service';

export class UrlController {
  static async create(req: Request, res: Response): Promise<Response> {
    try {
      // `validateUrl` middleware guarantees a valid `url` here
      const { url } = req.body;

      const result = await UrlService.createShortUrl(url);
      return res.status(201).json(result);
    } catch {
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  static async redirect(req: Request, res: Response): Promise<void | Response> {
    try {
      const shortCode = req.params.shortCode as string;

      const originalUrl = await UrlService.getOriginalUrl(shortCode);

      if (originalUrl) {
        return res.redirect(originalUrl);
      }

      return res.status(404).json({ error: 'URL not found' });
    } catch {
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
}
