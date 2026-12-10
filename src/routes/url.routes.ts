import { Router } from 'express';
import { UrlController } from '../controllers/url.controller';
import { validateUrl } from '../middlewares/validateUrl';
import { createUrlLimiter, redirectLimiter } from '../middlewares/rateLimiter';

const urlRouter = Router();

urlRouter.post('/create', createUrlLimiter, validateUrl, UrlController.create);
urlRouter.get('/:shortCode', redirectLimiter, UrlController.redirect);

export default urlRouter;
