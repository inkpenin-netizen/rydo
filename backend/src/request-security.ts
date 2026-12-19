import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';

// A router-wide bound covers authenticated endpoints as well as public APIs.
// Each backend process has its own limiter; use a shared store before scaling.
export function apiRequestLimit(): RequestHandler {
  return rateLimit({
    windowMs: 60_000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Wait a minute and try again.' },
  });
}

export const rejectEncodedBodies: RequestHandler = (req, res, next) => {
  const encoding = req.get('content-encoding');
  if (encoding && encoding.toLowerCase() !== 'identity') {
    res.status(415).json({ error: 'Compressed request bodies are not supported.' });
    return;
  }
  next();
};
