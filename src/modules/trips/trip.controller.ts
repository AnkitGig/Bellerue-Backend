import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { tripService } from './trip.service';

export const tripController = {
  listAdmin: asyncHandler(async (req: Request, res: Response) => {
    const result = await tripService.list(req.query);
    res.json({ success: true, ...result });
  }),

  listOperator: asyncHandler(async (req: Request, res: Response) => {
    const result = await tripService.list(req.query, { operatorId: req.user!.operatorId! });
    res.json({ success: true, ...result });
  }),

  listDriver: asyncHandler(async (req: Request, res: Response) => {
    const result = await tripService.list(req.query, { driverId: req.user!.driverId! });
    res.json({ success: true, ...result });
  }),

  listCustomer: asyncHandler(async (req: Request, res: Response) => {
    const result = await tripService.list(req.query, { customerId: req.user!.customerId! });
    res.json({ success: true, ...result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const u = req.user!;
    const scope =
      u.role === 'SUPER_ADMIN'
        ? {}
        : u.role === 'OPERATOR'
          ? { operatorId: u.operatorId! }
          : u.role === 'DRIVER'
            ? { driverId: u.driverId! }
            : { customerId: u.customerId! };
    const data = await tripService.getById(String(req.params.id), scope);
    res.json({ success: true, data });
  }),
};
