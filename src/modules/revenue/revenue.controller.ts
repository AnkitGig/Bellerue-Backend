import type { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../utils/asyncHandler';

export const revenueController = {
  summary: asyncHandler(async (req: Request, res: Response) => {
    const scopedOperatorId = req.user!.role === 'SUPER_ADMIN' ? undefined : req.user!.operatorId!;
    const completed = await prisma.trip.findMany({
      where: { status: 'COMPLETED', ...(scopedOperatorId ? { operatorId: scopedOperatorId } : {}) },
      include: { operator: { select: { id: true, name: true } } },
    });

    const totals = completed.reduce(
      (acc, t) => {
        const gross = Number(t.amount);
        const driver = Number(t.driverEarning);
        const fee = Number(t.platformFee);
        return {
          trips: acc.trips + 1,
          gross: acc.gross + gross,
          driver: acc.driver + driver,
          fee: acc.fee + fee,
          operator: acc.operator + (gross - driver - fee),
        };
      },
      { trips: 0, gross: 0, driver: 0, fee: 0, operator: 0 }
    );

    res.json({ success: true, data: totals });
  }),
};
