import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { logAudit } from '../../lib/audit';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  description: z.string().min(1),
  cost: z.number().min(0),
});

// GET /maintenance
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { vehicleId, status } = req.query as Record<string, string>;
  const logs = await req.tenantDb!.maintenanceLog.findMany({
    where: {
      ...(vehicleId && { vehicleId }),
      ...(status && { status: status as 'OPEN' | 'CLOSED' }),
    },
    include: { vehicle: { select: { id: true, name: true, registrationNumber: true } } },
    orderBy: { openedAt: 'desc' },
  });
  res.json(logs);
});

// GET /maintenance/:id
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const log = await req.tenantDb!.maintenanceLog.findFirst({ where: { id: req.params.id }, include: { vehicle: true } });
  if (!log) { res.status(404).json({ error: 'Maintenance log not found' }); return; }
  res.json(log);
});

// POST /vehicles/:vehicleId/maintenance
router.post('/vehicles/:vehicleId/open', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.vehicleId } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }
  if (vehicle.status === 'ON_TRIP') { res.status(400).json({ error: 'Cannot open maintenance for a vehicle on a trip' }); return; }

  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  // Rule 9: $transaction — log + set vehicle IN_SHOP
  const [log] = await prisma.$transaction([
    prisma.maintenanceLog.create({
      data: {
        ...parsed.data,
        vehicleId: req.params.vehicleId,
        organizationId: req.user!.organizationId,
      },
      include: { vehicle: true },
    }),
    prisma.vehicle.update({ where: { id: req.params.vehicleId }, data: { status: 'IN_SHOP' } }),
  ]);

  logAudit({ user: req.user!, entityType: 'MaintenanceLog', entityId: log.id, action: 'CREATE', after: log as unknown as Record<string, unknown> });
  res.status(201).json(log);
});

// PATCH /maintenance/:id/close — Rule 10
router.patch('/:id/close', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const log = await req.tenantDb!.maintenanceLog.findFirst({ where: { id: req.params.id }, include: { vehicle: true } });
  if (!log) { res.status(404).json({ error: 'Maintenance log not found' }); return; }
  if (log.status !== 'OPEN') { res.status(400).json({ error: 'Log is already closed' }); return; }

  let updatedLog;
  if (log.vehicle.status !== 'RETIRED') {
    const [ml] = await prisma.$transaction([
      prisma.maintenanceLog.update({ where: { id: log.id }, data: { status: 'CLOSED', closedAt: new Date() }, include: { vehicle: true } }),
      prisma.vehicle.update({ where: { id: log.vehicleId }, data: { status: 'AVAILABLE', maintenanceDueFlag: false } }),
    ]);
    updatedLog = ml;
  } else {
    updatedLog = await prisma.maintenanceLog.update({ where: { id: log.id }, data: { status: 'CLOSED', closedAt: new Date() }, include: { vehicle: true } });
  }

  logAudit({ user: req.user!, entityType: 'MaintenanceLog', entityId: log.id, action: 'STATUS_CHANGE', before: { status: 'OPEN' }, after: { status: 'CLOSED' } });
  res.json(updatedLog);
});

export default router;
