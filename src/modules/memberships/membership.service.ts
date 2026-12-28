import type { Status } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';

export const membershipService = {
  async listByOperator(operatorId: string, query: { page?: unknown; limit?: unknown; status?: string }) {
    const { page, limit, skip } = getPagination(query);
    const where: Record<string, unknown> = { operatorId };
    if (query.status && query.status !== 'ALL') where.status = query.status;

    const [items, total] = await Promise.all([
      prisma.membership.findMany({
        where,
        skip,
        take: limit,
        orderBy: { appliedAt: 'desc' },
        include: { driver: { include: { user: { select: { name: true, email: true, phone: true } } } } },
      }),
      prisma.membership.count({ where }),
    ]);
    return buildPaginatedResponse(items, total, page, limit);
  },

  async apply(driverId: string, operatorId: string) {
    const existing = await prisma.membership.findUnique({
      where: { driverId_operatorId: { driverId, operatorId } },
    });
    if (existing) throw new ApiError(409, 'You have already applied to this operator.');
    return prisma.membership.create({ data: { driverId, operatorId, status: 'PENDING' } });
  },

  async setStatus(id: string, operatorId: string, status: Status, reason?: string) {
    const existing = await prisma.membership.findFirst({ where: { id, operatorId } });
    if (!existing) throw new ApiError(404, 'Membership request not found.');
    return prisma.membership.update({ where: { id }, data: { status, reason: reason ?? null } });
  },
};
