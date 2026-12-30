import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { vehicleService } from './vehicle.service';

export const vehicleController = {
  listAdmin: asyncHandler(async (req: Request, res: Response) => {
    const result = await vehicleService.list(req.query);
    res.json({ success: true, ...result });
  }),

  listOperator: asyncHandler(async (req: Request, res: Response) => {
    const result = await vehicleService.list(req.query, req.user!.operatorId!);
    res.json({ success: true, ...result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const scoped = req.user!.role === 'SUPER_ADMIN' ? undefined : req.user!.operatorId!;
    const data = await vehicleService.getById(String(req.params.id), scoped);
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await vehicleService.create(req.user!.operatorId!, req.body);
    res.status(201).json({ success: true, data });
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const data = await vehicleService.setStatus(String(req.params.id), req.body.status, req.body.reason);
    res.json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const data = await vehicleService.remove(String(req.params.id), req.user!.operatorId!);
    res.json({ success: true, data });
  }),
};
