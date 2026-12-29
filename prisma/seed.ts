import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('demo1234', 10);

  // Platform settings
  await prisma.platformSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      platformName: 'Bellerue',
      supportEmail: 'support@bellerue.be',
      feeRate: 0.05,
      documentTypes: ['Company registration', 'VAT certificate', 'Transport licence', 'Insurance certificate'],
    },
  });

  // Operators
  const op1 = await prisma.operator.upsert({
    where: { code: 'OP-001' },
    update: {},
    create: {
      code: 'OP-001',
      name: 'Senne Mobility BV',
      contact: 'Sofie Peeters',
      email: 'sofie@senne-mobility.be',
      phone: '+32 472 12 34 56',
      vat: 'BE 0478.123.456',
      city: 'Brussels',
      status: 'APPROVED',
    },
  });

  // Users
  await prisma.user.upsert({
    where: { email: 'admin@demo.be' },
    update: {},
    create: { name: 'Super Admin', email: 'admin@demo.be', passwordHash, role: 'SUPER_ADMIN' },
  });

  await prisma.user.upsert({
    where: { email: 'brussels@demo.be' },
    update: {},
    create: {
      name: 'Sofie Peeters',
      email: 'brussels@demo.be',
      passwordHash,
      role: 'OPERATOR',
      operatorId: op1.id,
    },
  });

  const driverUser = await prisma.user.upsert({
    where: { email: 'driver@demo.be' },
    update: {},
    create: {
      name: 'John Janssens',
      email: 'driver@demo.be',
      phone: '+32 470 00 00 01',
      passwordHash,
      role: 'DRIVER',
      driver: { create: { licenceExpiry: '14/08/2028', address: 'Brussels, Belgium' } },
    },
    include: { driver: true },
  });

  await prisma.user.upsert({
    where: { email: 'customer@demo.be' },
    update: {},
    create: {
      name: 'Emma Jacobs',
      email: 'customer@demo.be',
      phone: '+32 471 11 11 11',
      passwordHash,
      role: 'CUSTOMER',
      customer: { create: {} },
    },
  });

  if (driverUser.driver) {
    await prisma.membership.upsert({
      where: { driverId_operatorId: { driverId: driverUser.driver.id, operatorId: op1.id } },
      update: {},
      create: { driverId: driverUser.driver.id, operatorId: op1.id, status: 'APPROVED' },
    });
  }

  await prisma.vehicle.upsert({
    where: { plate: '1-ABC-101' },
    update: {},
    create: {
      operatorId: op1.id,
      plate: '1-ABC-101',
      model: 'Mercedes E-Class',
      fuel: 'Hybrid',
      seats: 4,
      year: 2023,
      vehicleType: 'Sedan',
      colour: 'Black',
      insurer: 'AG Insurance',
      policyNo: 'POL-2026-001',
      status: 'APPROVED',
    },
  });

  // Default vehicle categories (shown in Customer app "Choose a ride")
  const categories = [
    {
      name: 'Bellerue Taxi',
      slug: 'bellerue-taxi',
      description: 'Licensed Brussels taxi',
      minSeats: 1,
      maxSeats: 4,
      baseFare: 2.5,
      perKm: 1.8,
      perMin: 0.35,
      minFare: 6.0,
      commissionPercent: 0,
      sortOrder: 1,
      isActive: true,
    },
    {
      name: 'Comfort Sedan',
      slug: 'comfort-sedan',
      description: 'Spacious hybrid',
      minSeats: 1,
      maxSeats: 4,
      baseFare: 3.0,
      perKm: 2.1,
      perMin: 0.4,
      minFare: 7.5,
      commissionPercent: 0,
      sortOrder: 2,
      isActive: true,
    },
    {
      name: 'Van XL',
      slug: 'van-xl',
      description: 'Group & luggage',
      minSeats: 1,
      maxSeats: 8,
      baseFare: 4.0,
      perKm: 2.6,
      perMin: 0.5,
      minFare: 9.5,
      commissionPercent: 0,
      sortOrder: 3,
      isActive: true,
    },
  ];
  for (const cat of categories) {
    await prisma.vehicleCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log('Seed completed! Demo password for all users: demo1234');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
