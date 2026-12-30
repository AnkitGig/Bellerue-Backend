import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { assignmentService } from './assignment.service';

export const assignmentController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await assignmentService.list(req.user!.operatorId!, req.query);
    res.json({ success: true, ...result });
  }),

  assign: asyncHandler(async (req: Request, res: Response) => {
    const data = await assignmentService.assign(req.user!.operatorId!, req.body);
    res.status(201).json({ success: true, data });
  }),

  endToday: asyncHandler(async (req: Request, res: Response) => {
    const data = await assignmentService.endToday(String(req.params.id), req.user!.operatorId!);
    res.json({ success: true, data });
  }),

  cancel: asyncHandler(async (req: Request, res: Response) => {
    const data = await assignmentService.cancel(String(req.params.id), req.user!.operatorId!);
    res.json({ success: true, data });
  }),
};
