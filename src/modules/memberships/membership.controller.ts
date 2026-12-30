import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { membershipService } from './membership.service';

export const membershipController = {
  listByOperator: asyncHandler(async (req: Request, res: Response) => {
    const result = await membershipService.listByOperator(req.user!.operatorId!, req.query);
    res.json({ success: true, ...result });
  }),

  apply: asyncHandler(async (req: Request, res: Response) => {
    const data = await membershipService.apply(req.user!.driverId!, req.body.operatorId);
    res.status(201).json({ success: true, data });
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const data = await membershipService.setStatus(
      String(req.params.id),
      req.user!.operatorId!,
      req.body.status,
      req.body.reason
    );
    res.json({ success: true, data });
  }),
};
