import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';

export interface SavedAddressInput {
  category?: 'Home' | 'Work' | 'Airport' | 'Other';
  label?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}

export const savedAddressService = {
  async list(customerId: string) {
    return prisma.savedAddress.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async create(customerId: string, data: Required<Pick<SavedAddressInput, 'label' | 'address'>> & SavedAddressInput) {
    return prisma.savedAddress.create({
      data: {
        customerId,
        category: data.category ?? 'Other',
        label: data.label.trim(),
        address: data.address.trim(),
        lat: data.lat ?? null,
        lng: data.lng ?? null,
      },
    });
  },

  async update(id: string, customerId: string, data: SavedAddressInput) {
    const existing = await prisma.savedAddress.findFirst({
      where: { id, customerId },
    });
    if (!existing) throw new ApiError(404, 'Saved address not found.');

    return prisma.savedAddress.update({
      where: { id },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.label !== undefined ? { label: data.label.trim() } : {}),
        ...(data.address !== undefined ? { address: data.address.trim() } : {}),
        ...(data.lat !== undefined ? { lat: data.lat } : {}),
        ...(data.lng !== undefined ? { lng: data.lng } : {}),
      },
    });
  },

  async remove(id: string, customerId: string) {
    const existing = await prisma.savedAddress.findFirst({
      where: { id, customerId },
    });
    if (!existing) throw new ApiError(404, 'Saved address not found.');

    await prisma.savedAddress.delete({ where: { id } });
    return { deleted: true };
  },
};
