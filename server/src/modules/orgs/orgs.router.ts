import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const router = Router();
router.use(authenticate);

const updateOrgSchema = z.object({
  name: z.string().min(2).optional(),
  expenseApprovalThreshold: z.number().positive().optional(),
  maxDailyDutyHours: z.number().positive().optional(),
  etaDelayThresholdPct: z.number().min(0).optional(),
  avgSpeedKmh: z.number().positive().optional(),
  safetyScoreThreshold: z.number().min(0).max(100).optional(),
});

const depotSchema = z.object({
  name: z.string().min(1),
  region: z.string().min(1),
  address: z.string().optional(),
});

// GET /orgs/me
router.get('/me', async (req: AuthRequest, res: Response): Promise<void> => {
  const org = await prisma.organization.findUnique({
    where: { id: req.user!.organizationId },
    include: { depots: true, _count: { select: { users: true, vehicles: true, drivers: true } } },
  });
  if (!org) { res.status(404).json({ error: 'Organization not found' }); return; }
  res.json(org);
});

// PATCH /orgs/me — Fleet Manager only
router.patch('/me', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = updateOrgSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const org = await prisma.organization.update({
    where: { id: req.user!.organizationId },
    data: parsed.data,
  });
  res.json(org);
});

// GET /orgs/me/users — Fleet Manager only
router.get('/me/users', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const users = await prisma.user.findMany({
    where: { organizationId: req.user!.organizationId },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(users);
});

// GET /orgs/me/depots
router.get('/me/depots', async (req: AuthRequest, res: Response): Promise<void> => {
  const depots = await prisma.depot.findMany({
    where: { organizationId: req.user!.organizationId },
    include: {
      _count: { select: { vehicles: true, drivers: true, users: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json(depots);
});

// POST /orgs/me/depots — Fleet Manager only
router.post('/me/depots', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = depotSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const depot = await prisma.depot.create({
    data: { ...parsed.data, organizationId: req.user!.organizationId },
  });
  res.status(201).json(depot);
});

// PATCH /orgs/me/depots/:id — Fleet Manager only
router.patch('/me/depots/:id', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = depotSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const depot = await prisma.depot.findFirst({
    where: { id: req.params.id, organizationId: req.user!.organizationId },
  });
  if (!depot) { res.status(404).json({ error: 'Depot not found' }); return; }

  const updated = await prisma.depot.update({ where: { id: depot.id }, data: parsed.data });
  res.json(updated);
});

// GET /orgs/me/dashboard — cross-depot roll-up
router.get('/me/dashboard', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const { depotId } = req.query as { depotId?: string };
  const orgId = req.user!.organizationId;
  const depotFilter = depotId ? { depotId } : {};

  const [vehicles, drivers, trips, maintenanceLogs, pendingExpenses, expiringDocs, scheduledMaint] = await Promise.all([
    prisma.vehicle.findMany({ where: { organizationId: orgId, ...depotFilter } }),
    prisma.driver.findMany({ where: { organizationId: orgId, ...depotFilter } }),
    prisma.trip.findMany({ where: { organizationId: orgId, status: { in: ['DRAFT', 'DISPATCHED'] } } }),
    prisma.maintenanceLog.findMany({ where: { organizationId: orgId, status: 'OPEN' } }),
    prisma.expense.findMany({ where: { organizationId: orgId, approvalStatus: 'PENDING_APPROVAL' } }),
    prisma.vehicleDocument.findMany({
      where: {
        organizationId: orgId,
        expiryDate: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.maintenanceSchedule.findMany({ where: { organizationId: orgId, isDue: true } }),
  ]);

  const depots = await prisma.depot.findMany({ where: { organizationId: orgId } });

  res.json({
    totalVehicles: vehicles.length,
    availableVehicles: vehicles.filter(v => v.status === 'AVAILABLE').length,
    onTripVehicles: vehicles.filter(v => v.status === 'ON_TRIP').length,
    inShopVehicles: vehicles.filter(v => v.status === 'IN_SHOP').length,
    retiredVehicles: vehicles.filter(v => v.status === 'RETIRED').length,
    activeVehicles: vehicles.filter(v => v.status !== 'RETIRED').length,
    activeTrips: trips.filter(t => t.status === 'DISPATCHED').length,
    pendingTrips: trips.filter(t => t.status === 'DRAFT').length,
    driversOnDuty: drivers.filter(d => d.status === 'ON_TRIP').length,
    totalDrivers: drivers.length,
    fleetUtilization: vehicles.filter(v => v.status !== 'RETIRED').length > 0
      ? Math.round((vehicles.filter(v => v.status === 'ON_TRIP').length / vehicles.filter(v => v.status !== 'RETIRED').length) * 100)
      : 0,
    openMaintenanceLogs: maintenanceLogs.length,
    pendingExpenses: pendingExpenses.length,
    expiringDocuments: expiringDocs.length,
    maintenanceDue: scheduledMaint.length,
    depots: depots.map(d => ({ id: d.id, name: d.name })),
  });
});

export default router;
