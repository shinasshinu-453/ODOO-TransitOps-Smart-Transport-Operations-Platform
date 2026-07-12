/**
 * Tenant Isolation Test Suite
 *
 * Proves that a user from Organization B CANNOT read, update, or delete
 * any record belonging to Organization A — even when guessing the ID directly.
 *
 * All 5 mandatory assertions:
 *   1. Org B GET /vehicles/:orgAVehicleId → 404
 *   2. Org B PATCH /vehicles/:orgAVehicleId → 404
 *   3. Org B DELETE /vehicles/:orgAVehicleId → 404
 *   4. Org B GET /vehicles (list) → [] (zero results)
 *   5. Org B GET /drivers/:orgADriverId → 404
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { request, prisma, createTestUser, cleanupOrg } from './helpers';
import bcrypt from 'bcrypt';

let orgAToken: string;
let orgBToken: string;
let orgAId: string;
let orgBId: string;
let orgAVehicleId: string;
let orgADriverId: string;

beforeAll(async () => {
  // Create two completely separate organizations
  const orgA = await createTestUser({ role: 'FLEET_MANAGER', suffix: 'iso-a' });
  const orgB = await createTestUser({ role: 'FLEET_MANAGER', suffix: 'iso-b' });

  orgAToken = orgA.token;
  orgBToken = orgB.token;
  orgAId = orgA.orgId;
  orgBId = orgB.orgId;

  // Create a vehicle in Org A
  const vehicleRes = await request
    .post('/vehicles')
    .set('Authorization', `Bearer ${orgAToken}`)
    .send({
      registrationNumber: 'TEST-A-001',
      name: 'Org A Truck',
      type: 'Truck',
      maxLoadCapacityKg: 10000,
      acquisitionCost: 1000000,
      region: 'Test',
    });
  orgAVehicleId = vehicleRes.body.id;

  // Create a driver in Org A
  const driverRes = await request
    .post('/drivers')
    .set('Authorization', `Bearer ${orgAToken}`)
    .send({
      name: 'Org A Driver',
      licenseNumber: 'TEST-DRV-001',
      licenseCategory: 'CE',
      licenseExpiryDate: new Date(Date.now() + 365 * 86400000).toISOString(),
      contactNumber: '9000000001',
      safetyScore: 90,
    });
  orgADriverId = driverRes.body.id;
});

afterAll(async () => {
  await cleanupOrg(orgAId);
  await cleanupOrg(orgBId);
  await prisma.$disconnect();
});

describe('Tenant Isolation — Cross-Org Data Access', () => {

  it('1. Org B cannot GET Org A vehicle by ID → 404', async () => {
    const res = await request
      .get(`/vehicles/${orgAVehicleId}`)
      .set('Authorization', `Bearer ${orgBToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });

  it('2. Org B cannot PATCH Org A vehicle → 404', async () => {
    const res = await request
      .patch(`/vehicles/${orgAVehicleId}`)
      .set('Authorization', `Bearer ${orgBToken}`)
      .send({ name: 'Hijacked Vehicle' });

    expect(res.status).toBe(404);
  });

  it('3. Org B cannot DELETE Org A vehicle → 404', async () => {
    const res = await request
      .delete(`/vehicles/${orgAVehicleId}`)
      .set('Authorization', `Bearer ${orgBToken}`);

    expect(res.status).toBe(404);

    // Verify Org A vehicle still exists in DB
    const stillExists = await prisma.vehicle.findUnique({ where: { id: orgAVehicleId } });
    expect(stillExists).not.toBeNull();
  });

  it('4. Org B GET /vehicles returns ZERO results (not Org A vehicles)', async () => {
    const res = await request
      .get('/vehicles')
      .set('Authorization', `Bearer ${orgBToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    // Org B has no vehicles of its own — list must be empty
    expect(res.body.length).toBe(0);
    // Ensure Org A's vehicle is NOT in the list
    const ids = res.body.map((v: { id: string }) => v.id);
    expect(ids).not.toContain(orgAVehicleId);
  });

  it('5. Org B cannot GET Org A driver by ID → 404', async () => {
    const res = await request
      .get(`/drivers/${orgADriverId}`)
      .set('Authorization', `Bearer ${orgBToken}`);

    expect(res.status).toBe(404);
  });

  it('6. Unauthenticated request → 401', async () => {
    const res = await request.get(`/vehicles/${orgAVehicleId}`);
    expect(res.status).toBe(401);
  });

  it('7. Org A can still access its own vehicle → 200', async () => {
    const res = await request
      .get(`/vehicles/${orgAVehicleId}`)
      .set('Authorization', `Bearer ${orgAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(orgAVehicleId);
  });
});
