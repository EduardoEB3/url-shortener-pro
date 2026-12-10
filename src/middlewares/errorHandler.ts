import { NextFunction, Request, Response } from 'express';

// Errors raised by express.json() (body-parser) carry a `type` we can map
// to a client error instead of a misleading 500.
const CLIENT_ERRORS: Record<string, { status: number; error: string }> = {
  'entity.parse.failed': { status: 400, error: 'Invalid JSON body' },
  'entity.too.large': { status: 413, error: 'Payload too large' },
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.error(err);

  const type = (err as { type?: unknown } | null)?.type;
  const clientError =
    typeof type === 'string' ? CLIENT_ERRORS[type] : undefined;

  if (clientError) {
    return res.status(clientError.status).json({ error: clientError.error });
  }

  // Never leak internal error messages to clients
  return res.status(500).json({ error: 'Internal Server Error' });
};
