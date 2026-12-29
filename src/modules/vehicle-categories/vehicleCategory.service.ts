import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';

function toSlug(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface VehicleCategoryInput {
  name?: string;
  description?: string | null;
  minSeats?: number;
  maxSeats?: number;
  baseFare?: number;
  perKm?: number;
  perMin?: number;
  minFare?: number;
  commissionPercent?: number;
  sortOrder?: number;
  isActive?: boolean;
}

export const vehicleCategoryService = {
  async list(activeOnly = false) {
    return prisma.vehicleCategory.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { vehicles: true } } },
    });
  },

  async getById(id: string) {
    const cat = await prisma.vehicleCategory.findUnique({
      where: { id },
      include: { _count: { select: { vehicles: true } } },
    });
    if (!cat) throw new ApiError(404, 'Vehicle category not found.');
    return cat;
  },

  async create(data: VehicleCategoryInput, imageUrl?: string) {
    const name = String(data.name ?? '').trim();
    const slug = toSlug(name);
    if (!slug) throw new ApiError(400, 'Invalid category name.');

    const existing = await prisma.vehicleCategory.findFirst({
      where: { OR: [{ name }, { slug }] },
    });
    if (existing) throw new ApiError(409, 'A vehicle category with this name already exists.');

    if ((data.minSeats ?? 1) > (data.maxSeats ?? 4)) {
      throw new ApiError(400, 'Minimum seats cannot be greater than maximum seats.');
    }

    return prisma.vehicleCategory.create({
      data: {
        name,
        slug,
        description: data.description ?? null,
        image: imageUrl ?? null,
        minSeats: data.minSeats ?? 1,
        maxSeats: data.maxSeats ?? 4,
        baseFare: data.baseFare ?? 2.5,
        perKm: data.perKm ?? 1.8,
        perMin: data.perMin ?? 0.35,
        minFare: data.minFare ?? 6.0,
        commissionPercent: data.commissionPercent ?? 0,
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive ?? true,
      },
      include: { _count: { select: { vehicles: true } } },
    });
  },

  async update(id: string, data: VehicleCategoryInput, imageUrl?: string) {
    const current = await prisma.vehicleCategory.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, 'Vehicle category not found.');

    const updateData: Record<string, unknown> = { ...data };

    if (data.name && data.name.trim() !== current.name) {
      const name = data.name.trim();
      const slug = toSlug(name);
      const duplicate = await prisma.vehicleCategory.findFirst({
        where: { id: { not: id }, OR: [{ name }, { slug }] },
      });
      if (duplicate) throw new ApiError(409, 'A vehicle category with this name already exists.');
      updateData.name = name;
      updateData.slug = slug;
    }

    const minSeats = data.minSeats ?? current.minSeats;
    const maxSeats = data.maxSeats ?? current.maxSeats;
    if (minSeats > maxSeats) {
      throw new ApiError(400, 'Minimum seats cannot be greater than maximum seats.');
    }

    if (imageUrl) updateData.image = imageUrl;

    return prisma.vehicleCategory.update({
      where: { id },
      data: updateData as any,
      include: { _count: { select: { vehicles: true } } },
    });
  },

  async remove(id: string) {
    const cat = await prisma.vehicleCategory.findUnique({
      where: { id },
      include: { _count: { select: { vehicles: true } } },
    });
    if (!cat) throw new ApiError(404, 'Vehicle category not found.');
    if (cat._count.vehicles > 0) {
      throw new ApiError(
        409,
        `Cannot delete "${cat.name}" because ${cat._count.vehicles} vehicle(s) are assigned to it. Deactivate it instead.`
      );
    }
    await prisma.vehicleCategory.delete({ where: { id } });
    return { deleted: true };
  },
};
