import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { buildPaginatedResponse, getPagination } from '../../utils/pagination';

function enrichTrip<
  T extends {
    ratings?: { byRole: string; score: number }[];
    vehicle?: { id: string; plate: string; model: string; [key: string]: unknown } | null;
    operator?: { id: string; name: string; [key: string]: unknown } | null;
  },
>(trip: T) {
  const myRating = trip.ratings?.find((r) => r.byRole === 'CUSTOMER')?.score ?? null;
  return {
    ...trip,
    myRating,
    vehicle: trip.vehicle
      ? {
          ...trip.vehicle,
          plateNumber: trip.vehicle.plate,
        }
      : null,
    operator: trip.operator
      ? {
          ...trip.operator,
          companyName: trip.operator.name,
        }
      : null,
  };
}

export const tripService = {
  async list(
    query: { page?: unknown; limit?: unknown; status?: string; operatorId?: string; driverId?: string; search?: string },
    scope: { operatorId?: string; driverId?: string; customerId?: string } = {}
  ) {
    const { page, limit, skip } = getPagination(query);
    const where: Record<string, unknown> = {};
    if (scope.operatorId) where.operatorId = scope.operatorId;
    else if (query.operatorId) where.operatorId = query.operatorId;
    if (scope.driverId) where.driverId = scope.driverId;
    else if (query.driverId) where.driverId = query.driverId;
    if (scope.customerId) where.customerId = scope.customerId;
    if (query.status && query.status !== 'ALL') where.status = query.status;
    if (query.search) {
      where.OR = [
        { code: { contains: query.search } },
        { pickup: { contains: query.search } },
        { destination: { contains: query.search } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.trip.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tripDate: 'desc' },
        include: {
          category: { select: { id: true, name: true, slug: true, image: true, minSeats: true, maxSeats: true } },
          operator: { select: { id: true, name: true } },
          driver: { include: { user: { select: { name: true, phone: true, avatar: true } } } },
          vehicle: { select: { id: true, plate: true, model: true, colour: true, vehicleType: true, fuel: true, seats: true } },
          ratings: { select: { byRole: true, score: true } },
        },
      }),
      prisma.trip.count({ where }),
    ]);

    return buildPaginatedResponse(items.map(enrichTrip), total, page, limit);
  },

  async getById(id: string, scope: { operatorId?: string; driverId?: string; customerId?: string } = {}) {
    const trip = await prisma.trip.findFirst({
      where: { id, ...scope },
      include: {
        category: { select: { id: true, name: true, slug: true, image: true, minSeats: true, maxSeats: true } },
        operator: true,
        driver: { include: { user: { select: { name: true, phone: true, avatar: true } } } },
        vehicle: true,
        customer: { include: { user: { select: { name: true, phone: true, avatar: true } } } },
        payment: true,
        ratings: true,
      },
    });
    if (!trip) throw new ApiError(404, 'Trip not found.');
    return enrichTrip(trip);
  },
};
