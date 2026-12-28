import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';

export function requireOperatorScope(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new ApiError(401, 'Authentication required.'));
  if (req.user.role === 'SUPER_ADMIN') return next();
  if (!req.user.operatorId) {
    return next(new ApiError(403, 'Operator account is not linked to a company.'));
  }
  next();
}
