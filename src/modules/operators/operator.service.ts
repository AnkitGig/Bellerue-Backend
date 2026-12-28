import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';
import type { Status } from '@prisma/client';

export const operatorService = {
  async list(query: { page?: unknown; limit?: unknown; status?: string; search?: string }) {
    const { page, limit, skip } = getPagination(query);
    const where: Record<string, unknown> = {};
    if (query.status && query.status !== 'ALL') where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { city: { contains: query.search } },
        { vat: { contains: query.search } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.operator.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { vehicles: true, memberships: true, trips: true, documents: true } },
        },
      }),
      prisma.operator.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  },

  async getById(id: string) {
    const op = await prisma.operator.findUnique({
      where: { id },
      include: {
        vehicles: true,
        documents: { where: { vehicleId: null, driverId: null } },
        memberships: { include: { driver: { include: { user: { select: { name: true, email: true, phone: true } } } } } },
        trips: { orderBy: { tripDate: 'desc' }, take: 20 },
      },
    });
    if (!op) throw new ApiError(404, 'Operator not found.');
    return op;
  },

  async create(data: {
    name: string;
    contact: string;
    email?: string;
    phone?: string;
    vat: string;
    regNo?: string;
    address?: string;
    postalCode?: string;
    city: string;
    country: string;
    website?: string;
    description?: string;
  }) {
    const count = await prisma.operator.count();
    const code = `OP-${String(count + 1).padStart(3, '0')}`;
    return prisma.operator.create({ data: { ...data, code } });
  },

  async updateProfile(id: string, data: Record<string, unknown>) {
    const existing = await prisma.operator.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Operator not found.');

    const verifiedChanged =
      (data.name && data.name !== existing.name) ||
      (data.vat && data.vat !== existing.vat) ||
      (data.regNo !== undefined && (data.regNo ?? '') !== (existing.regNo ?? ''));

    return prisma.operator.update({
      where: { id },
      data: {
        ...data,
        status: verifiedChanged && existing.status !== 'SUSPENDED' ? 'UNDER_REVIEW' : existing.status,
      },
    });
  },

  async setStatus(id: string, status: Status, reason?: string) {
    const op = await prisma.operator.update({
      where: { id },
      data: { status, reason: reason ?? null },
    });
    await prisma.notification.create({
      data: {
        audience: id,
        title: `Operator status: ${status}`,
        text: `${op.name} status updated to ${status.replace('_', ' ')}.${reason ? ` Note: ${reason}` : ''}`,
      },
    });
    return op;
  },
};
