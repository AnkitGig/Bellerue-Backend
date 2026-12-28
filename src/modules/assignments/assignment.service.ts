import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';

export const assignmentService = {
  async list(operatorId: string, query: { page?: unknown; limit?: unknown }) {
    const { page, limit, skip } = getPagination(query);
    const where = { operatorId };
    const [items, total] = await Promise.all([
      prisma.assignment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { start: 'desc' },
        include: {
          driver: { include: { user: { select: { name: true, phone: true } } } },
          vehicle: { select: { id: true, plate: true, model: true } },
        },
      }),
      prisma.assignment.count({ where }),
    ]);
    return buildPaginatedResponse(items, total, page, limit);
  },

  async assign(operatorId: string, data: { driverId: string; vehicleId: string; start: string; end?: string | null }) {
    const startDate = new Date(data.start);
    const endDate = data.end ? new Date(data.end) : null;
    if (endDate && endDate < startDate) {
      throw new ApiError(400, 'End date is before start date.');
    }

    const membership = await prisma.membership.findFirst({
      where: { driverId: data.driverId, operatorId, status: 'APPROVED' },
    });
    if (!membership) throw new ApiError(400, 'Driver is not approved for your company.');

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: data.vehicleId, operatorId, status: 'APPROVED' },
    });
    if (!vehicle) throw new ApiError(400, 'Vehicle is not approved.');

    const far = new Date('9999-12-31');
    const existing = await prisma.assignment.findMany({ where: { vehicleId: data.vehicleId } });
    const overlaps = existing.some((x) => {
      const xEnd = x.end ?? far;
      const nEnd = endDate ?? far;
      return startDate <= xEnd && x.start <= nEnd;
    });
    if (overlaps) throw new ApiError(409, 'Vehicle is already assigned in this period.');

    return prisma.assignment.create({
      data: { operatorId, driverId: data.driverId, vehicleId: data.vehicleId, start: startDate, end: endDate },
    });
  },

  async endToday(id: string, operatorId: string) {
    const existing = await prisma.assignment.findFirst({ where: { id, operatorId } });
    if (!existing) throw new ApiError(404, 'Assignment not found.');
    return prisma.assignment.update({ where: { id }, data: { end: new Date() } });
  },

  async cancel(id: string, operatorId: string) {
    const existing = await prisma.assignment.findFirst({ where: { id, operatorId } });
    if (!existing) throw new ApiError(404, 'Assignment not found.');
    if (existing.start <= new Date()) {
      throw new ApiError(400, 'Only future scheduled assignments can be cancelled. Use End today for active ones.');
    }
    await prisma.assignment.delete({ where: { id } });
    return { cancelled: true };
  },
};
