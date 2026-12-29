import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { authService } from './auth.service';

export const authController = {
  operatorPlans: asyncHandler(async (_req: Request, res: Response) => {
    res.json({ success: true, data: authService.getOperatorPlans() });
  }),

  searchOperators: asyncHandler(async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '');
    const data = await authService.searchOperators(q);
    res.json({ success: true, data });
  }),

  lookupOperator: asyncHandler(async (req: Request, res: Response) => {
    const vat = String(req.query.vat ?? '');
    const result = await authService.lookupOperatorByVat(vat);
    res.json({ success: true, data: result });
  }),

  registerOperator: asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
    const result = await authService.registerOperator(req.body, files);
    res.status(201).json({ success: true, data: result });
  }),

  registerDriver: asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
    const result = await authService.registerDriver(req.body, files);
    res.status(201).json({ success: true, data: result });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body.email, req.body.password);
    res.json({ success: true, data: result });
  }),

  register: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.refresh(req.body.refreshToken);
    res.json({ success: true, data: result });
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.me(req.user!.id);
    res.json({ success: true, data: user });
  }),
};
