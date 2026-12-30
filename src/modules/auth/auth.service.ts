import type { Plan } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken, signRefreshToken, verifyRefreshToken, type TokenPayload } from '../../utils/jwt';

export const OPERATOR_PLANS: Record<
  Plan,
  {
    id: Plan;
    name: string;
    priceMonthly: number;
    vehicles: number;
    drivers: number;
    bonusDrivers: number;
    includedDriverCapacity: number;
    extraVehiclePrice: number;
    freeToEarn: number;
    freeDaysAfterPayment: number;
  }
> = {
  BASIC: {
    id: 'BASIC',
    name: 'Basic',
    priceMonthly: 99,
    vehicles: 1,
    drivers: 2,
    bonusDrivers: 1,
    includedDriverCapacity: 3,
    extraVehiclePrice: 35,
    freeToEarn: 100,
    freeDaysAfterPayment: 30,
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    priceMonthly: 199,
    vehicles: 2,
    drivers: 4,
    bonusDrivers: 2,
    includedDriverCapacity: 6,
    extraVehiclePrice: 30,
    freeToEarn: 200,
    freeDaysAfterPayment: 30,
  },
  PREMIUM: {
    id: 'PREMIUM',
    name: 'Premium',
    priceMonthly: 299,
    vehicles: 4,
    drivers: 8,
    bonusDrivers: 3,
    includedDriverCapacity: 11,
    extraVehiclePrice: 25,
    freeToEarn: 300,
    freeDaysAfterPayment: 30,
  },
};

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
  getOperatorPlans() {
    return Object.values(OPERATOR_PLANS);
  },

  async searchOperators(q: string) {
    const query = q.trim();
    if (!query) return [];
    return prisma.operator.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { phone: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        name: true,
        city: true,
      },
      take: 10,
      orderBy: { name: 'asc' },
    });
  },

  async lookupOperatorByVat(vat: string) {
    const cleaned = vat.trim();
    if (!cleaned) throw new ApiError(400, 'VAT or registration number is required.');
    const found = await prisma.operator.findFirst({
      where: {
        OR: [
          { vat: { equals: cleaned, mode: 'insensitive' } },
          { regNo: { equals: cleaned, mode: 'insensitive' } },
        ],
      },
      select: { id: true, code: true, name: true, vat: true, address: true, city: true, country: true },
    });
    return { found: Boolean(found), operator: found };
  },

  async registerOperator(
    data: {
      companyName: string;
      vatNumber: string;
      companyAddress?: string;
      city: string;
      country: string;
      alsoDriver: boolean;
      plan: Plan;
      name: string;
      phone?: string;
      email: string;
      password: string;
      vehicleCount: number;
      invitedDriverIds: string[];
      licenseRegions: { region: string; dueDate?: string }[];
      acceptedTerms: boolean;
    },
    files: Record<string, Express.Multer.File[]> = {}
  ) {
    const email = data.email.toLowerCase().trim();
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) throw new ApiError(409, 'Email is already registered.');

    const existingVat = await prisma.operator.findUnique({ where: { vat: data.vatNumber.trim() } });
    if (existingVat) throw new ApiError(409, 'An operator with this VAT number is already registered.');

    // Recompute authoritative plan limits server-side
    const planMeta = OPERATOR_PLANS[data.plan];
    if (data.invitedDriverIds.length > planMeta.includedDriverCapacity) {
      throw new ApiError(
        400,
        `Selected ${planMeta.name} plan includes up to ${planMeta.includedDriverCapacity} drivers.`
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const opCount = await prisma.operator.count();
    const code = `OP-${String(opCount + 1).padStart(3, '0')}`;

    const result = await prisma.$transaction(async (tx) => {
      const operator = await tx.operator.create({
        data: {
          code,
          name: data.companyName.trim(),
          contact: data.name.trim(),
          email,
          phone: data.phone,
          vat: data.vatNumber.trim(),
          address: data.companyAddress,
          city: data.city || 'Brussels',
          country: data.country || 'Belgium',
          status: 'PENDING',
          plan: planMeta.id,
          vehicleCapacity: data.vehicleCount,
          driverCapacity: planMeta.includedDriverCapacity,
          freeToEarn: planMeta.freeToEarn,
          alsoDriver: data.alsoDriver,
          licenseRegions: data.licenseRegions,
          invitedDriverIds: data.invitedDriverIds,
          acceptedTerms: data.acceptedTerms,
          description: `Plan: ${planMeta.name} (€${planMeta.priceMonthly}/mo) · ${data.vehicleCount} vehicle(s)${data.alsoDriver ? ' · Also a driver' : ''}`,
        },
      });

      const user = await tx.user.create({
        data: {
          name: data.name.trim(),
          email,
          phone: data.phone,
          passwordHash,
          role: 'OPERATOR',
          operatorId: operator.id,
          driver: data.alsoDriver ? { create: { address: data.companyAddress } } : undefined,
        },
        include: { driver: true, customer: true },
      });

      const docMappings: { field: string; type: string; region?: string }[] = [
        { field: 'companyRegDoc', type: 'Company registration' },
        { field: 'brusselsLicenseDoc', type: 'Brussels license', region: 'Brussels' },
        { field: 'flandersLicenseDoc', type: 'Flanders license', region: 'Flanders' },
        { field: 'walloniaLicenseDoc', type: 'Wallonia license', region: 'Wallonia' },
      ];

      const createdDocs = [];
      for (const mapping of docMappings) {
        const file = files[mapping.field]?.[0];
        if (!file) continue;
        const regionMeta = mapping.region
          ? data.licenseRegions.find((r) => r.region === mapping.region)
          : undefined;
        const doc = await tx.companyDocument.create({
          data: {
            operatorId: operator.id,
            type: mapping.type,
            name: file.originalname,
            mime: file.mimetype,
            url: `/uploads/${file.filename}`,
            expiry: regionMeta?.dueDate ?? null,
            status: 'PENDING',
          },
        });
        createdDocs.push(doc);
      }

      await tx.notification.create({
        data: {
          audience: 'admin',
          title: 'New operator request',
          text: `${operator.name} (${planMeta.name} plan) submitted an operator registration for review.`,
        },
      });

      return { operator, user, documents: createdDocs };
    });

    const payload = toTokenPayload(result.user);
    return {
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        phone: result.user.phone,
        role: result.user.role,
        operatorId: result.operator.id,
        driverId: payload.driverId,
      },
      operator: {
        id: result.operator.id,
        code: result.operator.code,
        name: result.operator.name,
        status: result.operator.status,
        plan: result.operator.plan,
        vehicleCapacity: result.operator.vehicleCapacity,
        driverCapacity: result.operator.driverCapacity,
        freeToEarn: Number(result.operator.freeToEarn),
        freeDaysAfterPayment: planMeta.freeDaysAfterPayment,
      },
      documents: result.documents,
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

  async registerDriver(
    data: {
      firstName: string;
      lastName: string;
      phone?: string;
      email: string;
      password: string;
      hasOperator: boolean;
      operatorId?: string;
      acceptedTerms: boolean;
    },
    files: Record<string, Express.Multer.File[]> = {}
  ) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new ApiError(409, 'Email is already registered.');

    const fullName = `${data.firstName} ${data.lastName}`.trim();
    const passwordHash = await bcrypt.hash(data.password, 10);

    const linkedOperator =
      data.hasOperator && data.operatorId
        ? await prisma.operator.findUnique({ where: { id: data.operatorId } })
        : null;

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: fullName,
          email,
          phone: data.phone,
          passwordHash,
          role: 'DRIVER',
          driver: { create: {} },
        },
        include: { driver: true, customer: true },
      });

      const driverId = user.driver!.id;

      let membership = null;
      if (linkedOperator) {
        membership = await tx.membership.create({
          data: { driverId, operatorId: linkedOperator.id, status: 'PENDING' },
        });
      }

      const createdDocs = [];
      if (linkedOperator) {
        const docMappings = [
          { field: 'idDoc', type: 'Identity document' },
          { field: 'drivingLicenceDoc', type: 'Driving licence' },
          { field: 'driverCardDoc', type: 'Driver card' },
        ];
        for (const mapping of docMappings) {
          const file = files[mapping.field]?.[0];
          if (!file) continue;
          const doc = await tx.companyDocument.create({
            data: {
              operatorId: linkedOperator.id,
              driverId,
              type: mapping.type,
              name: file.originalname,
              mime: file.mimetype,
              url: `/uploads/${file.filename}`,
              status: 'PENDING',
            },
          });
          createdDocs.push(doc);
        }
      }

      await tx.notification.create({
        data: {
          audience: linkedOperator ? linkedOperator.id : 'admin',
          title: 'New driver application',
          text: `${fullName} submitted a driver registration for review.`,
        },
      });

      return { user, membership, documents: createdDocs };
    });

    const payload = toTokenPayload(result.user);
    return {
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        phone: result.user.phone,
        role: result.user.role,
        driverId: payload.driverId,
      },
      membership: result.membership,
      documents: result.documents,
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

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

  async register(data: {
    firstName?: string;
    lastName?: string;
    name?: string;
    email: string;
    phone?: string;
    password: string;
    companyName?: string;
    vatNumber?: string;
    role: 'DRIVER' | 'CUSTOMER';
  }) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new ApiError(409, 'Email is already registered.');

    const cleanPhone = data.phone?.trim() || null;
    if (cleanPhone) {
      const phoneExists = await prisma.user.findUnique({ where: { phone: cleanPhone } });
      if (phoneExists) throw new ApiError(409, 'Phone number is already registered.');
    }

    const firstName = data.firstName?.trim() || data.name?.trim().split(/\s+/)[0] || '';
    const lastName =
      data.lastName?.trim() ??
      (data.firstName ? '' : data.name?.trim().split(/\s+/).slice(1).join(' ') || '');
    const fullName = data.name?.trim() || `${firstName} ${lastName}`.trim();

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: fullName,
        email,
        phone: cleanPhone,
        passwordHash,
        role: data.role,
        driver: data.role === 'DRIVER' ? { create: {} } : undefined,
        customer:
          data.role === 'CUSTOMER'
            ? {
                create: {
                  firstName: firstName || null,
                  lastName: lastName || null,
                  companyName: data.companyName?.trim() || null,
                  vatNumber: data.vatNumber?.trim() || null,
                },
              }
            : undefined,
      },
      include: { driver: true, customer: true },
    });

    const payload = toTokenPayload(user);
    return {
      user: {
        id: user.id,
        name: user.name,
        firstName: user.customer?.firstName ?? firstName,
        lastName: user.customer?.lastName ?? lastName,
        email: user.email,
        phone: user.phone,
        companyName: user.customer?.companyName ?? null,
        vatNumber: user.customer?.vatNumber ?? null,
        role: user.role,
        driverId: payload.driverId,
        customerId: payload.customerId,
      },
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
        avatar: true,
        gender: true,
        role: true,
        language: true,
        operatorId: true,
        operator: { select: { id: true, code: true, name: true, status: true, plan: true } },
        driver: { select: { id: true, isOnline: true, licenceExpiry: true, ratingAvg: true } },
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            companyName: true,
            companyAddress: true,
            vatNumber: true,
            ratingAvg: true,
          },
        },
      },
    });
    if (!user) throw new ApiError(404, 'User not found.');
    return user;
  },

  async updateProfile(
    userId: string,
    data: {
      name?: string;
      email?: string;
      phone?: string | null;
      gender?: string | null;
      companyName?: string | null;
      companyAddress?: string | null;
      vatNumber?: string | null;
    },
    avatarUrl?: string
  ) {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true },
    });
    if (!existing) throw new ApiError(404, 'User not found.');

    const nextEmail = data.email ? data.email.toLowerCase().trim() : undefined;
    if (nextEmail && nextEmail !== existing.email) {
      const emailTaken = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (emailTaken) throw new ApiError(409, 'Email is already registered.');
    }

    const nextPhone = data.phone === undefined ? undefined : data.phone?.trim() || null;
    if (nextPhone && nextPhone !== existing.phone) {
      const phoneTaken = await prisma.user.findUnique({ where: { phone: nextPhone } });
      if (phoneTaken) throw new ApiError(409, 'Phone number is already registered.');
    }

    const userUpdate: Record<string, unknown> = {};
    if (data.name !== undefined) userUpdate.name = data.name.trim();
    if (nextEmail !== undefined) userUpdate.email = nextEmail;
    if (nextPhone !== undefined) userUpdate.phone = nextPhone;
    if (data.gender !== undefined) userUpdate.gender = data.gender || null;
    if (avatarUrl) userUpdate.avatar = avatarUrl;

    await prisma.user.update({ where: { id: userId }, data: userUpdate as any });

    if (existing.customer) {
      const customerUpdate: Record<string, unknown> = {};
      if (data.name !== undefined) {
        const parts = data.name.trim().split(/\s+/);
        customerUpdate.firstName = parts[0] || null;
        customerUpdate.lastName = parts.slice(1).join(' ') || null;
      }
      if (data.companyName !== undefined) customerUpdate.companyName = data.companyName?.trim() || null;
      if (data.companyAddress !== undefined) customerUpdate.companyAddress = data.companyAddress?.trim() || null;
      if (data.vatNumber !== undefined) customerUpdate.vatNumber = data.vatNumber?.trim() || null;

      if (Object.keys(customerUpdate).length > 0) {
        await prisma.customer.update({
          where: { id: existing.customer.id },
          data: customerUpdate as any,
        });
      }
    }

    return this.me(userId);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(404, 'User not found.');

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) throw new ApiError(400, 'Current password is incorrect.');

    if (currentPassword === newPassword) {
      throw new ApiError(400, 'New password must be different from current password.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return { updated: true };
  },

  async forgotPassword(email: string) {
    const cleanEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) throw new ApiError(404, 'No account found with this email.');

    // Static OTP until email provider (SMTP/Resend/etc.) is configured
    const otp = '0000';
    const resetOtpExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await prisma.user.update({
      where: { id: user.id },
      data: { resetOtp: otp, resetOtpExpiry },
    });

    return { email: cleanEmail, expiresInMinutes: 15 };
  },

  async resetPassword(email: string, otp: string, newPassword: string) {
    const cleanEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) throw new ApiError(404, 'No account found with this email.');

    if (!user.resetOtp || user.resetOtp !== otp.trim()) {
      throw new ApiError(400, 'Invalid OTP.');
    }
    if (!user.resetOtpExpiry || user.resetOtpExpiry < new Date()) {
      throw new ApiError(400, 'OTP has expired. Please request a new one.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetOtp: null, resetOtpExpiry: null },
    });

    return { reset: true };
  },
};
