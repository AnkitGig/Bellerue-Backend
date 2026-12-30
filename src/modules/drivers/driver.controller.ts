import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { driverService } from './driver.service';

export const driverController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await driverService.list(req.query);
    res.json({ success: true, ...result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const scoped = req.user!.role === 'SUPER_ADMIN' ? undefined : req.user!.operatorId!;
    const data = await driverService.getById(String(req.params.id), scoped);
    res.json({ success: true, data });
  }),
};
