/**
 * Role-Scope Test Suite
 *
 * Proves:
 *   - Driver can only see their OWN trips
 *   - Financial Analyst cannot POST write routes
 *   - Safety Officer can only PATCH safetyScore on drivers, not vehicles or trips
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { request, prisma, createTestUser, cleanupOrg } from './helpers';

let fleetToken: string;
let driverAToken: string;
let driverBToken: string;
let financeToken: string;
let safetyToken: string;
let orgId: string;
let vehicleId: string;
let driverAId: string;
let driverBId: string;
let tripAId: string;

beforeAll(async () => {
  const fleet = await createTestUser({ role: 'FLEET_MANAGER', suffix: 'rs-fleet' });
  orgId = fleet.orgId;
  fleetToken = fleet.token;

  // Create other role users in the SAME org
  const [driverAUser, driverBUser, financeUser, safetyUser] = await Promise.all([
    prisma.user.create({
      data: { name: 'Driver A', email: `driver-a-${orgId.slice(0,6)}@test.com`, passwordHash: 'x', role: 'DRIVER', organizationId: orgId },
    }),
    prisma.user.create({
      data: { name: 'Driver B', email: `driver-b-${orgId.slice(0,6)}@test.com`, passwordHash: 'x', role: 'DRIVER', organizationId: orgId },
    }),
    prisma.user.create({
      data: { name: 'Finance', email: `finance-${orgId.slice(0,6)}@test.com`, passwordHash: 'x', role: 'FINANCIAL_ANALYST', organizationId: orgId },
    }),
    prisma.user.create({
      data: { name: 'Safety', email: `safety-${orgId.slice(0,6)}@test.com`, passwordHash: 'x', role: 'SAFETY_OFFICER', organizationId: orgId },
    }),
  ]);

  const { signToken } = await import('../src/lib/jwt');
  driverAToken = signToken({ userId: driverAUser.id, email: driverAUser.email, role: 'DRIVER', organizationId: orgId, orgName: 'Test' });
  driverBToken = signToken({ userId: driverBUser.id, email: driverBUser.email, role: 'DRIVER', organizationId: orgId, orgName: 'Test' });
  financeToken = signToken({ userId: financeUser.id, email: financeUser.email, role: 'FINANCIAL_ANALYST', organizationId: orgId, orgName: 'Test' });
  safetyToken = signToken({ userId: safetyUser.id, email: safetyUser.email, role: 'SAFETY_OFFICER', organizationId: orgId, orgName: 'Test' });

  // Create vehicle
  const vRes = await request.post('/vehicles').set('Authorization', `Bearer ${fleetToken}`)
    .send({ registrationNumber: 'RS-TEST-001', name: 'Role Test Truck', type: 'Truck', maxLoadCapacityKg: 10000, acquisitionCost: 100000, region: 'Test' });
  vehicleId = vRes.body.id;

  // Create drivers linked to users
  const dA = await prisma.driver.create({
    data: { name: 'Driver A', licenseNumber: `DRV-A-${orgId.slice(0,6)}`, licenseCategory: 'C', licenseExpiryDate: new Date(Date.now() + 365 * 86400000), contactNumber: '9000000001', organizationId: orgId, userId: driverAUser.id },
  });
  const dB = await prisma.driver.create({
    data: { name: 'Driver B', licenseNumber: `DRV-B-${orgId.slice(0,6)}`, licenseCategory: 'C', licenseExpiryDate: new Date(Date.now() + 365 * 86400000), contactNumber: '9000000002', organizationId: orgId, userId: driverBUser.id },
  });
  driverAId = dA.id;
  driverBId = dB.id;

  // Create trip for Driver A
  const tRes = await request.post('/trips').set('Authorization', `Bearer ${fleetToken}`)
    .send({ source: 'A', destination: 'B', vehicleId, driverId: driverAId, cargoWeightKg: 1000, plannedDistanceKm: 100, revenueAmount: 5000 });
  tripAId = tRes.body.id;
});

afterAll(async () => {
  await cleanupOrg(orgId);
  await prisma.$disconnect();
});

describe('Role Scope — Driver sees only own data', () => {
  it('Driver A can list trips and only sees own trip', async () => {
    const res = await request.get('/trips').set('Authorization', `Bearer ${driverAToken}`);
    expect(res.status).toBe(200);
    const ids = res.body.map((t: { id: string }) => t.id);
    expect(ids).toContain(tripAId);
  });

  it('Driver B cannot see Driver A trip in list', async () => {
    const res = await request.get('/trips').set('Authorization', `Bearer ${driverBToken}`);
    expect(res.status).toBe(200);
    const ids = res.body.map((t: { id: string }) => t.id);
    expect(ids).not.toContain(tripAId);
  });
});

describe('Role Scope — Financial Analyst is read-only', () => {
  it('Finance cannot create a vehicle → 403', async () => {
    const res = await request.post('/vehicles').set('Authorization', `Bearer ${financeToken}`)
      .send({ registrationNumber: 'FINANCE-001', name: 'Hijack', type: 'Truck', maxLoadCapacityKg: 1000, acquisitionCost: 100, region: 'X' });
    expect(res.status).toBe(403);
  });

  it('Finance cannot create a driver → 403', async () => {
    const res = await request.post('/drivers').set('Authorization', `Bearer ${financeToken}`)
      .send({ name: 'X', licenseNumber: 'Y', licenseCategory: 'A', licenseExpiryDate: new Date().toISOString(), contactNumber: '0' });
    expect(res.status).toBe(403);
  });

  it('Finance can read expenses → 200', async () => {
    const res = await request.get('/expenses').set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });
});

describe('Role Scope — Safety Officer limited writes', () => {
  it('Safety Officer can PATCH driver safetyScore → 200', async () => {
    const res = await request.patch(`/drivers/${driverAId}`)
      .set('Authorization', `Bearer ${safetyToken}`)
      .send({ safetyScore: 75, reason: 'Score adjusted after review' });
    expect(res.status).toBe(200);
    expect(res.body.safetyScore).toBe(75);
  });

  it('Safety Officer cannot create a vehicle → 403', async () => {
    const res = await request.post('/vehicles').set('Authorization', `Bearer ${safetyToken}`)
      .send({ registrationNumber: 'SAFETY-001', name: 'X', type: 'Truck', maxLoadCapacityKg: 1, acquisitionCost: 1, region: 'X' });
    expect(res.status).toBe(403);
  });

  it('Safety Officer cannot dispatch a trip → 403', async () => {
    const res = await request.patch(`/trips/${tripAId}/dispatch`)
      .set('Authorization', `Bearer ${safetyToken}`);
    expect(res.status).toBe(403);
  });
});
