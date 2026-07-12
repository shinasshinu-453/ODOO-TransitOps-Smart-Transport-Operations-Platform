import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database with 2 organizations...');

  // ─── Org 1: Kochi Logistics (primary demo org) ────────────────────────────
  const org1 = await prisma.organization.upsert({
    where: { slug: 'kochi-logistics' },
    update: {},
    create: {
      name: 'Kochi Logistics Pvt. Ltd.',
      slug: 'kochi-logistics',
      expenseApprovalThreshold: 10000,
      maxDailyDutyHours: 10,
      etaDelayThresholdPct: 20,
      safetyScoreThreshold: 65,
    },
  });

  const depot1 = await prisma.depot.upsert({
    where: { id: 'depot-kochi-main' },
    update: {},
    create: { id: 'depot-kochi-main', name: 'Kochi Main Depot', region: 'South', address: 'NH-66, Edapally, Kochi', organizationId: org1.id },
  });
  const depot2 = await prisma.depot.upsert({
    where: { id: 'depot-kozhikode' },
    update: {},
    create: { id: 'depot-kozhikode', name: 'Kozhikode Depot', region: 'North', address: 'Mavoor Road, Kozhikode', organizationId: org1.id },
  });

  const hash = (p: string) => bcrypt.hash(p, 10);

  // Org 1 Users
  const [u1, u2, u3, u4] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'fleet@transitops.com' },
      update: {},
      create: { name: 'Arjun Menon', email: 'fleet@transitops.com', passwordHash: await hash('password123'), role: 'FLEET_MANAGER', organizationId: org1.id, depotId: depot1.id },
    }),
    prisma.user.upsert({
      where: { email: 'driver@transitops.com' },
      update: {},
      create: { name: 'Ravi Kumar', email: 'driver@transitops.com', passwordHash: await hash('password123'), role: 'DRIVER', organizationId: org1.id, depotId: depot1.id },
    }),
    prisma.user.upsert({
      where: { email: 'safety@transitops.com' },
      update: {},
      create: { name: 'Priya Nair', email: 'safety@transitops.com', passwordHash: await hash('password123'), role: 'SAFETY_OFFICER', organizationId: org1.id },
    }),
    prisma.user.upsert({
      where: { email: 'finance@transitops.com' },
      update: {},
      create: { name: 'Deepa Thomas', email: 'finance@transitops.com', passwordHash: await hash('password123'), role: 'FINANCIAL_ANALYST', organizationId: org1.id },
    }),
  ]);

  // Org 1 Vehicles
  const [v1, v2, v3, v4, v5] = await Promise.all([
    prisma.vehicle.upsert({ where: { id: 'v1-kl' }, update: {}, create: { id: 'v1-kl', registrationNumber: 'KL-07-AX-1234', name: 'Atlas Heavy', type: 'Truck', maxLoadCapacityKg: 15000, odometerKm: 42000, acquisitionCost: 2500000, region: 'South', organizationId: org1.id, depotId: depot1.id } }),
    prisma.vehicle.upsert({ where: { id: 'v2-kl' }, update: {}, create: { id: 'v2-kl', registrationNumber: 'KL-07-BZ-5678', name: 'Swift Van', type: 'Van', maxLoadCapacityKg: 2500, odometerKm: 18000, acquisitionCost: 800000, region: 'South', organizationId: org1.id, depotId: depot1.id } }),
    prisma.vehicle.upsert({ where: { id: 'v3-kl' }, update: {}, create: { id: 'v3-kl', registrationNumber: 'KL-11-CY-9012', name: 'Titan Truck', type: 'Truck', maxLoadCapacityKg: 20000, odometerKm: 91000, acquisitionCost: 3200000, region: 'North', organizationId: org1.id, depotId: depot2.id } }),
    prisma.vehicle.upsert({ where: { id: 'v4-kl' }, update: {}, create: { id: 'v4-kl', registrationNumber: 'KL-04-DW-3456', name: 'City Sedan', type: 'Sedan', maxLoadCapacityKg: 500, odometerKm: 27000, acquisitionCost: 600000, region: 'South', organizationId: org1.id, depotId: depot1.id } }),
    prisma.vehicle.upsert({ where: { id: 'v5-kl' }, update: {}, create: { id: 'v5-kl', registrationNumber: 'KL-11-EV-7890', name: 'Express Bus', type: 'Bus', maxLoadCapacityKg: 5000, odometerKm: 65000, acquisitionCost: 1800000, region: 'North', status: 'IN_SHOP', organizationId: org1.id, depotId: depot2.id } }),
  ]);

  // Org 1 Drivers
  const [d1, d2, d3, d4, d5] = await Promise.all([
    prisma.driver.upsert({ where: { id: 'd1-kl' }, update: {}, create: { id: 'd1-kl', name: 'Ravi Kumar', licenseNumber: 'KL0120230001', licenseCategory: 'CE', licenseExpiryDate: new Date('2026-12-31'), contactNumber: '9876543210', safetyScore: 92, organizationId: org1.id, depotId: depot1.id, userId: u2.id } }),
    prisma.driver.upsert({ where: { id: 'd2-kl' }, update: {}, create: { id: 'd2-kl', name: 'Suresh Pillai', licenseNumber: 'KL0220230002', licenseCategory: 'C', licenseExpiryDate: new Date('2025-08-15'), contactNumber: '9876543211', safetyScore: 78, organizationId: org1.id, depotId: depot1.id } }),
    prisma.driver.upsert({ where: { id: 'd3-kl' }, update: {}, create: { id: 'd3-kl', name: 'Joseph Varghese', licenseNumber: 'KL0320230003', licenseCategory: 'BE', licenseExpiryDate: new Date('2027-03-20'), contactNumber: '9876543212', safetyScore: 55, status: 'SUSPENDED', organizationId: org1.id, depotId: depot2.id } }),
    prisma.driver.upsert({ where: { id: 'd4-kl' }, update: {}, create: { id: 'd4-kl', name: 'Anoop Krishnan', licenseNumber: 'KL0420230004', licenseCategory: 'D', licenseExpiryDate: new Date('2026-06-10'), contactNumber: '9876543213', safetyScore: 88, organizationId: org1.id, depotId: depot2.id } }),
    prisma.driver.upsert({ where: { id: 'd5-kl' }, update: {}, create: { id: 'd5-kl', name: 'Binu George', licenseNumber: 'KL0520230005', licenseCategory: 'CE', licenseExpiryDate: new Date('2025-09-01'), contactNumber: '9876543214', safetyScore: 71, organizationId: org1.id, depotId: depot1.id } }),
  ]);

  // Org 1 Trips
  const trip1 = await prisma.trip.upsert({
    where: { id: 'trip1-kl' }, update: {},
    create: {
      id: 'trip1-kl', source: 'Kochi', destination: 'Kozhikode',
      cargoWeightKg: 8000, plannedDistanceKm: 190, actualDistanceKm: 198,
      fuelConsumedLiters: 44, revenueAmount: 28000,
      status: 'COMPLETED', vehicleId: v1.id, driverId: d1.id,
      dispatchedAt: new Date(Date.now() - 86400000 * 3),
      completedAt: new Date(Date.now() - 86400000 * 3 + 14400000),
      plannedEtaHours: 3.17, isDelayed: false,
      organizationId: org1.id,
    },
  });

  const trip2 = await prisma.trip.upsert({
    where: { id: 'trip2-kl' }, update: {},
    create: {
      id: 'trip2-kl', source: 'Kozhikode', destination: 'Thrissur',
      cargoWeightKg: 12000, plannedDistanceKm: 120,
      status: 'DISPATCHED', vehicleId: v3.id, driverId: d4.id,
      dispatchedAt: new Date(Date.now() - 7200000),
      plannedEtaHours: 2, isDelayed: false,
      organizationId: org1.id,
    },
  });

  await prisma.tripStop.createMany({
    skipDuplicates: true,
    data: [
      { id: 'ts1', tripId: trip2.id, sequenceOrder: 1, location: 'Kozhikode', status: 'ARRIVED', actualArrival: new Date(Date.now() - 7200000) },
      { id: 'ts2', tripId: trip2.id, sequenceOrder: 2, location: 'Palakkad', plannedArrival: new Date(Date.now() - 3600000), status: 'PENDING' },
      { id: 'ts3', tripId: trip2.id, sequenceOrder: 3, location: 'Thrissur', plannedArrival: new Date(), status: 'PENDING' },
    ],
  });

  // Maintenance logs
  await prisma.maintenanceLog.upsert({
    where: { id: 'ml1-kl' }, update: {},
    create: { id: 'ml1-kl', vehicleId: v5.id, description: 'Engine overhaul — major service', cost: 85000, status: 'OPEN', organizationId: org1.id },
  });
  await prisma.maintenanceLog.upsert({
    where: { id: 'ml2-kl' }, update: {},
    create: { id: 'ml2-kl', vehicleId: v1.id, description: 'Tyre replacement', cost: 22000, status: 'CLOSED', closedAt: new Date(Date.now() - 86400000 * 7), organizationId: org1.id },
  });

  // Fuel logs (one anomalous)
  await prisma.fuelLog.upsert({
    where: { id: 'fl1-kl' }, update: {},
    create: { id: 'fl1-kl', vehicleId: v1.id, liters: 44, cost: 4048, date: new Date(Date.now() - 86400000 * 3), tripId: trip1.id, isAnomaly: false, expectedLiters: 44, organizationId: org1.id },
  });
  await prisma.fuelLog.upsert({
    where: { id: 'fl2-kl' }, update: {},
    create: { id: 'fl2-kl', vehicleId: v2.id, liters: 65, cost: 5980, date: new Date(Date.now() - 86400000), isAnomaly: true, expectedLiters: 40, organizationId: org1.id },
  });

  // Expenses (one pending approval)
  await prisma.expense.upsert({
    where: { id: 'ex1-kl' }, update: {},
    create: { id: 'ex1-kl', vehicleId: v1.id, type: 'TOLL', amount: 850, description: 'NH-66 toll charges', approvalStatus: 'NOT_REQUIRED', organizationId: org1.id },
  });
  await prisma.expense.upsert({
    where: { id: 'ex2-kl' }, update: {},
    create: { id: 'ex2-kl', vehicleId: v3.id, type: 'OTHER', amount: 15000, description: 'Emergency tyre + labour', approvalStatus: 'PENDING_APPROVAL', organizationId: org1.id },
  });

  // Vehicle documents (one expiring soon)
  await prisma.vehicleDocument.upsert({
    where: { id: 'vd1-kl' }, update: {},
    create: { id: 'vd1-kl', vehicleId: v1.id, type: 'INSURANCE', documentNumber: 'INS-2024-001', expiryDate: new Date(Date.now() + 20 * 86400000), organizationId: org1.id },
  });
  await prisma.vehicleDocument.upsert({
    where: { id: 'vd2-kl' }, update: {},
    create: { id: 'vd2-kl', vehicleId: v2.id, type: 'PUC', documentNumber: 'PUC-2024-002', expiryDate: new Date(Date.now() + 180 * 86400000), organizationId: org1.id },
  });

  // Maintenance schedule
  await prisma.maintenanceSchedule.upsert({
    where: { id: 'ms1-kl' }, update: {},
    create: { id: 'ms1-kl', vehicleId: v1.id, triggerType: 'ODOMETER_INTERVAL', intervalKm: 10000, lastServiceOdometer: 35000, isDue: false, organizationId: org1.id },
  });

  // Safety score history
  await prisma.safetyScoreHistory.upsert({
    where: { id: 'ssh1-kl' }, update: {},
    create: { id: 'ssh1-kl', driverId: d3.id, score: 55, reason: 'Rash driving incident reported', changedByUserId: u3.id, organizationId: org1.id },
  });

  // ─── Org 2: Chennai Express (for isolation test) ──────────────────────────
  const org2 = await prisma.organization.upsert({
    where: { slug: 'chennai-express' },
    update: {},
    create: { name: 'Chennai Express Freight', slug: 'chennai-express' },
  });

  const org2User = await prisma.user.upsert({
    where: { email: 'fleet2@transitops.com' },
    update: {},
    create: { name: 'Tamil Fleet Manager', email: 'fleet2@transitops.com', passwordHash: await hash('password123'), role: 'FLEET_MANAGER', organizationId: org2.id },
  });

  await prisma.vehicle.upsert({
    where: { id: 'v1-tn' }, update: {},
    create: { id: 'v1-tn', registrationNumber: 'TN-01-AA-0001', name: 'Chennai Runner', type: 'Truck', maxLoadCapacityKg: 10000, acquisitionCost: 1500000, region: 'East', organizationId: org2.id },
  });

  console.log('✅ Seed complete!');
  console.log('');
  console.log('Demo credentials (Org 1 — Kochi Logistics):');
  console.log('  fleet@transitops.com   / password123  [FLEET_MANAGER]');
  console.log('  driver@transitops.com  / password123  [DRIVER]');
  console.log('  safety@transitops.com  / password123  [SAFETY_OFFICER]');
  console.log('  finance@transitops.com / password123  [FINANCIAL_ANALYST]');
  console.log('');
  console.log('Org 2 (isolation test):');
  console.log('  fleet2@transitops.com  / password123  [FLEET_MANAGER]');
}

main().catch(console.error).finally(() => prisma.$disconnect());
