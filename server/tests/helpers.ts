import supertest from 'supertest';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { signToken } from '../src/lib/jwt';
import app from '../src/app';
import type { Role } from '@prisma/client';

export const request = supertest(app);
export const prisma = new PrismaClient();

/**
 * Create a test organization and user, return a signed JWT.
 * Each call creates a UNIQUE org + user to guarantee isolation.
 */
export async function createTestUser(opts: {
  role?: Role;
  suffix?: string;
}): Promise<{ token: string; userId: string; orgId: string; orgName: string }> {
  const suffix = opts.suffix ?? Math.random().toString(36).slice(2, 8);
  const role = opts.role ?? 'FLEET_MANAGER';

  const org = await prisma.organization.create({
    data: { name: `Test Org ${suffix}`, slug: `test-org-${suffix}` },
  });

  const user = await prisma.user.create({
    data: {
      name: `Test User ${suffix}`,
      email: `test-${suffix}@example.com`,
      passwordHash: await bcrypt.hash('password', 10),
      role,
      organizationId: org.id,
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    organizationId: org.id,
    orgName: org.name,
  });

  return { token, userId: user.id, orgId: org.id, orgName: org.name };
}

/** Clean up test data created during tests */
export async function cleanupOrg(orgId: string): Promise<void> {
  // Order matters: delete child records first
  await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
  await prisma.safetyScoreHistory.deleteMany({ where: { organizationId: orgId } });
  await prisma.fuelLog.deleteMany({ where: { organizationId: orgId } });
  await prisma.expense.deleteMany({ where: { organizationId: orgId } });
  await prisma.maintenanceLog.deleteMany({ where: { organizationId: orgId } });
  await prisma.vehicleDocument.deleteMany({ where: { organizationId: orgId } });
  await prisma.maintenanceSchedule.deleteMany({ where: { organizationId: orgId } });
  await prisma.tripStop.deleteMany({ where: { trip: { organizationId: orgId } } });
  await prisma.trip.deleteMany({ where: { organizationId: orgId } });
  await prisma.driver.deleteMany({ where: { organizationId: orgId } });
  await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
  await prisma.user.deleteMany({ where: { organizationId: orgId } });
  await prisma.depot.deleteMany({ where: { organizationId: orgId } });
  await prisma.organization.delete({ where: { id: orgId } });
}
