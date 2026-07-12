import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { logAudit } from '../../lib/audit';
import { prisma } from '../../lib/prisma';

const router = Router();
router.use(authenticate);

const driverSchema = z.object({
  name: z.string().min(1),
  licenseNumber: z.string().min(1),
  licenseCategory: z.string().min(1),
  licenseExpiryDate: z.string(),
  contactNumber: z.string().min(1),
  safetyScore: z.number().min(0).max(100).optional(),
  status: z.enum(['AVAILABLE', 'ON_TRIP', 'OFF_DUTY', 'SUSPENDED']).optional(),
  depotId: z.string().optional(),
});

const safetyScoreSchema = z.object({
  safetyScore: z.number().min(0).max(100),
  reason: z.string().optional(),
});

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, depotId, q } = req.query as Record<string, string>;
  const db = req.tenantDb!;

  const drivers = await db.driver.findMany({
    where: {
      ...(status && { status: status as never }),
      ...(depotId && { depotId }),
      ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { licenseNumber: { contains: q, mode: 'insensitive' } }] }),
    },
    include: { depot: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(drivers);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const driver = await req.tenantDb!.driver.findFirst({
    where: { id: req.params.id },
    include: { depot: true, safetyScoreHistories: { orderBy: { changedAt: 'desc' }, take: 20, include: { changedBy: { select: { name: true } } } } },
  });
  if (!driver) { res.status(404).json({ error: 'Driver not found' }); return; }
  res.json(driver);
});

router.post('/', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = driverSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const driver = await req.tenantDb!.driver.create({
    data: { ...parsed.data, licenseExpiryDate: new Date(parsed.data.licenseExpiryDate), organizationId: req.user!.organizationId },
  });
  logAudit({ user: req.user!, entityType: 'Driver', entityId: driver.id, action: 'CREATE', after: driver as unknown as Record<string, unknown> });
  res.status(201).json(driver);
});

router.patch('/:id', requireRole(['FLEET_MANAGER', 'SAFETY_OFFICER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const before = await req.tenantDb!.driver.findFirst({ where: { id: req.params.id } });
  if (!before) { res.status(404).json({ error: 'Driver not found' }); return; }

  // Safety Officers can only update safetyScore
  const isSafetyOfficer = req.user!.role === 'SAFETY_OFFICER';
  let updateData: Record<string, unknown>;

  if (isSafetyOfficer) {
    const parsed = safetyScoreSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }
    updateData = { safetyScore: parsed.data.safetyScore };

    // Record safety score history
    await prisma.safetyScoreHistory.create({
      data: {
        driverId: req.params.id,
        score: parsed.data.safetyScore,
        reason: parsed.data.reason ?? '',
        changedByUserId: req.user!.userId,
        organizationId: req.user!.organizationId,
      },
    });
  } else {
    const parsed = driverSchema.partial().safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }
    updateData = {
      ...parsed.data,
      licenseExpiryDate: parsed.data.licenseExpiryDate ? new Date(parsed.data.licenseExpiryDate) : undefined,
    };

    // Record safety score history if score changed
    if (parsed.data.safetyScore !== undefined && parsed.data.safetyScore !== before.safetyScore) {
      await prisma.safetyScoreHistory.create({
        data: {
          driverId: req.params.id,
          score: parsed.data.safetyScore,
          reason: 'Updated by Fleet Manager',
          changedByUserId: req.user!.userId,
          organizationId: req.user!.organizationId,
        },
      });
    }
  }

  const driver = await req.tenantDb!.driver.update({ where: { id: req.params.id }, data: updateData });
  logAudit({ user: req.user!, entityType: 'Driver', entityId: driver.id, action: 'UPDATE', before: before as unknown as Record<string, unknown>, after: driver as unknown as Record<string, unknown> });
  res.json(driver);
});

router.delete('/:id', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const driver = await req.tenantDb!.driver.findFirst({ where: { id: req.params.id } });
  if (!driver) { res.status(404).json({ error: 'Driver not found' }); return; }
  await req.tenantDb!.driver.delete({ where: { id: req.params.id } });
  logAudit({ user: req.user!, entityType: 'Driver', entityId: req.params.id, action: 'DELETE', before: driver as unknown as Record<string, unknown> });
  res.status(204).send();
});

export default router;
