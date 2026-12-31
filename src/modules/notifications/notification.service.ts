import { prisma } from '../../config/prisma';

export type NotificationType =
  | 'RIDE_ACCEPTED'
  | 'DRIVER_ARRIVED'
  | 'TRIP_STARTED'
  | 'TRIP_COMPLETED'
  | 'TRIP_CANCELLED'
  | 'NO_DRIVER'
  | 'INVOICE'
  | 'PROMO'
  | 'OFFER'
  | 'REFERRAL'
  | 'SYSTEM'
  | 'GENERAL';

export async function notifyUser(params: {
  userId?: string | null;
  audience?: string;
  type: NotificationType;
  title: string;
  message: string;
}) {
  if (!params.userId && !params.audience) return;
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId ?? null,
        audience: params.audience ?? params.userId ?? 'customer',
        type: params.type,
        title: params.title,
        text: params.message,
      },
    });
  } catch {
    // Non-blocking: never fail main ride flow due to notification write
  }
}
