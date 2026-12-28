import type { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../utils/asyncHandler';

export const notificationController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const u = req.user!;
    const audience = u.role === 'SUPER_ADMIN' ? 'admin' : u.operatorId ?? u.id;
    const notes = await prisma.notification.findMany({
      where: { OR: [{ audience }, { userId: u.id }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: notes });
  }),

  markAllRead: asyncHandler(async (req: Request, res: Response) => {
    const u = req.user!;
    const audience = u.role === 'SUPER_ADMIN' ? 'admin' : u.operatorId ?? u.id;
    await prisma.notification.updateMany({
      where: { OR: [{ audience }, { userId: u.id }], read: false },
      data: { read: true },
    });
    res.json({ success: true, message: 'All notifications marked as read' });
  }),
};
