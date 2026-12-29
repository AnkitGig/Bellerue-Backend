import type { Status } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';

export const vehicleService = {
  async list(
    query: { page?: unknown; limit?: unknown; operatorId?: string; status?: string; fuel?: string; search?: string },
    scopedOperatorId?: string
  ) {
    const { page, limit, skip } = getPagination(query);
    const where: Record<string, unknown> = {};
    if (scopedOperatorId) where.operatorId = scopedOperatorId;
    else if (query.operatorId) where.operatorId = query.operatorId;
    if (query.status && query.status !== 'ALL') where.status = query.status;
    if (query.fuel && query.fuel !== 'ALL') where.fuel = query.fuel;
    if (query.search) {
      where.OR = [{ plate: { contains: query.search } }, { model: { contains: query.search } }];
    }

    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          operator: { select: { id: true, name: true, code: true } },
          category: { select: { id: true, name: true, slug: true, image: true, minSeats: true, maxSeats: true } },
        },
      }),
      prisma.vehicle.count({ where }),
    ]);
    return buildPaginatedResponse(items, total, page, limit);
  },

  async getById(id: string, scopedOperatorId?: string) {
    const v = await prisma.vehicle.findFirst({
      where: { id, ...(scopedOperatorId ? { operatorId: scopedOperatorId } : {}) },
      include: {
        operator: true,
        category: true,
        documents: true,
        assignments: true,
        trips: { take: 10, orderBy: { tripDate: 'desc' } },
      },
    });
    if (!v) throw new ApiError(404, 'Vehicle not found.');
    return v;
  },

  async create(operatorId: string, data: Record<string, unknown>) {
    const plate = String(data.plate).trim().toUpperCase();
    const exists = await prisma.vehicle.findUnique({ where: { plate } });
    if (exists) throw new ApiError(409, 'This registration number already exists.');
    return prisma.vehicle.create({
      data: { ...(data as any), plate, operatorId, status: 'PENDING' },
    });
  },

  async setStatus(id: string, status: Status, reason?: string) {
    return prisma.vehicle.update({ where: { id }, data: { status, reason: reason ?? null } });
  },

  async remove(id: string, operatorId: string) {
    const v = await prisma.vehicle.findFirst({
      where: { id, operatorId },
      include: { _count: { select: { trips: true, assignments: true } } },
    });
    if (!v) throw new ApiError(404, 'Vehicle not found.');
    if (v._count.trips > 0 || v._count.assignments > 0) {
      throw new ApiError(409, 'This vehicle has trips or assignments, so it cannot be deleted.');
    }
    await prisma.vehicle.delete({ where: { id } });
    return { deleted: true };
  },
};
