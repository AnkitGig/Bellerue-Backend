import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken, signRefreshToken, verifyRefreshToken, type TokenPayload } from '../../utils/jwt';

function toTokenPayload(user: {
  id: string;
  email: string;
  role: TokenPayload['role'];
  operatorId: string | null;
  driver?: { id: string } | null;
  customer?: { id: string } | null;
}): TokenPayload {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    operatorId: user.operatorId,
    driverId: user.driver?.id ?? null,
    customerId: user.customer?.id ?? null,
  };
}

export const authService = {
  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { driver: true, customer: true, operator: true },
    });
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Invalid email or password.');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new ApiError(401, 'Invalid email or password.');
    }
    const payload = toTokenPayload(user);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        language: user.language,
        operatorId: user.operatorId,
        driverId: payload.driverId,
        customerId: payload.customerId,
      },
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

  async register(data: { name: string; email: string; phone?: string; password: string; role: 'DRIVER' | 'CUSTOMER' }) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new ApiError(409, 'Email is already registered.');

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email,
        phone: data.phone,
        passwordHash,
        role: data.role,
        driver: data.role === 'DRIVER' ? { create: {} } : undefined,
        customer: data.role === 'CUSTOMER' ? { create: {} } : undefined,
      },
      include: { driver: true, customer: true },
    });

    const payload = toTokenPayload(user);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        driverId: payload.driverId,
        customerId: payload.customerId,
      },
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

  async refresh(refreshToken: string) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        include: { driver: true, customer: true },
      });
      if (!user || !user.isActive) throw new ApiError(401, 'User not found.');
      const nextPayload = toTokenPayload(user);
      return {
        accessToken: signAccessToken(nextPayload),
        refreshToken: signRefreshToken(nextPayload),
      };
    } catch {
      throw new ApiError(401, 'Invalid or expired refresh token.');
    }
  },

  async me(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        language: true,
        operatorId: true,
        operator: { select: { id: true, code: true, name: true, status: true } },
        driver: { select: { id: true, isOnline: true, licenceExpiry: true, ratingAvg: true } },
        customer: { select: { id: true, ratingAvg: true } },
      },
    });
    if (!user) throw new ApiError(404, 'User not found.');
    return user;
  },
};
