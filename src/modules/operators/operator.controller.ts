import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { operatorService } from './operator.service';

export const operatorController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await operatorService.list(req.query);
    res.json({ success: true, ...result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id ? String(req.params.id) : req.user!.operatorId!;
    const data = await operatorService.getById(id);
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await operatorService.create(req.body);
    res.status(201).json({ success: true, data });
  }),

  updateOwn: asyncHandler(async (req: Request, res: Response) => {
    const data = await operatorService.updateProfile(req.user!.operatorId!, req.body);
    res.json({ success: true, data });
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const data = await operatorService.setStatus(String(req.params.id), req.body.status, req.body.reason);
    res.json({ success: true, data });
  }),
};
