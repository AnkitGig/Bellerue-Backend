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
    const data = notes.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.text,
      type: n.type || 'SYSTEM',
      isRead: n.read,
      createdAt: n.createdAt.toISOString(),
    }));
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Notifications fetched successfully',
      data,
    });
  }),

  markAllRead: asyncHandler(async (req: Request, res: Response) => {
    const u = req.user!;
    const audience = u.role === 'SUPER_ADMIN' ? 'admin' : u.operatorId ?? u.id;
    await prisma.notification.updateMany({
      where: { OR: [{ audience }, { userId: u.id }], read: false },
      data: { read: true },
    });
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'All notifications marked as read',
      data: { updated: true },
    });
  }),
};
