import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';

export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({ success: false, statusCode: err.statusCode, message: err.message });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      statusCode: 400,
      message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  console.error(err);
  res.status(500).json({ success: false, statusCode: 500, message: 'Internal server error' });
}
