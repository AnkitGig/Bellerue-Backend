import type { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../utils/asyncHandler';

export const settingController = {
  get: asyncHandler(async (_req: Request, res: Response) => {
    const setting = await prisma.platformSetting.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        documentTypes: ['Company registration', 'VAT certificate', 'Transport licence', 'Insurance certificate'],
      },
    });
    res.json({ success: true, data: setting });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const setting = await prisma.platformSetting.upsert({
      where: { id: 'default' },
      update: req.body,
      create: {
        id: 'default',
        documentTypes: ['Company registration', 'VAT certificate', 'Transport licence', 'Insurance certificate'],
        ...req.body,
      },
    });
    res.json({ success: true, data: setting });
  }),
};
