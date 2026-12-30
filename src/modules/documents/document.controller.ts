import type { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../utils/asyncHandler';

export const documentController = {
  upload: asyncHandler(async (req: Request, res: Response) => {
    const file = req.file;
    const operatorId = req.body.operatorId || req.user!.operatorId;
    const doc = await prisma.companyDocument.create({
      data: {
        operatorId,
        vehicleId: req.body.vehicleId || null,
        driverId: req.body.driverId || req.user!.driverId || null,
        type: req.body.type || 'Other',
        name: file?.originalname || req.body.name || 'document.pdf',
        mime: file?.mimetype || null,
        url: file ? `/uploads/${file.filename}` : null,
        expiry: req.body.expiry || null,
        status: 'PENDING',
      },
    });
    res.status(201).json({ success: true, data: doc });
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const doc = await prisma.companyDocument.update({
      where: { id: String(req.params.id) },
      data: { status: req.body.status, reason: req.body.reason ?? null },
    });
    res.json({ success: true, data: doc });
  }),
};
