import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';

export const driverService = {
  async list(query: { page?: unknown; limit?: unknown; search?: string }) {
    const { page, limit, skip } = getPagination(query);
    const where: Record<string, unknown> = {};
    if (query.search) {
      where.user = {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search, mode: 'insensitive' } },
        ],
      };
    }
    const [items, total] = await Promise.all([
      prisma.driver.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          memberships: {
            include: { operator: { select: { id: true, name: true } } },
          },
          documents: { select: { id: true, status: true } },
          trips: {
            where: { status: 'COMPLETED' },
            select: { driverEarning: true },
          },
          _count: { select: { trips: true } },
        },
      }),
      prisma.driver.count({ where }),
    ]);
    return buildPaginatedResponse(items, total, page, limit);
  },

  async getById(id: string, scopedOperatorId?: string) {
    const drv = await prisma.driver.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, language: true } },
        memberships: {
          where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined,
          include: { operator: { select: { id: true, name: true } } },
        },
        documents: { where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined },
        trips: { where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined, orderBy: { tripDate: 'desc' }, take: 20 },
      },
    });
    if (!drv) throw new ApiError(404, 'Driver not found.');
    if (scopedOperatorId && drv.memberships.length === 0) {
      throw new ApiError(403, 'Driver is not associated with your company.');
    }
    return drv;
  },
};
