import { Router, Response } from 'express';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { logAudit } from '../../lib/audit';
import { getUploadDir, getFileUrl, ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from '../../lib/storage';
import { VehicleStatus } from '@prisma/client';

const router = Router();
router.use(authenticate);

// Multer setup for vehicle document uploads
const upload = multer({
  dest: getUploadDir(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
  },
});

const vehicleSchema = z.object({
  registrationNumber: z.string().min(1),
  name: z.string().min(1),
  type: z.string().min(1),
  maxLoadCapacityKg: z.number().positive(),
  odometerKm: z.number().min(0).optional(),
  acquisitionCost: z.number().min(0),
  status: z.enum(['AVAILABLE', 'ON_TRIP', 'IN_SHOP', 'RETIRED']).optional(),
  region: z.string().min(1),
  depotId: z.string().optional(),
});

const documentSchema = z.object({
  type: z.enum(['INSURANCE', 'PUC', 'PERMIT', 'FITNESS_CERTIFICATE']),
  documentNumber: z.string().min(1),
  expiryDate: z.string(),
  fileUrl: z.string().optional(),
});

const scheduleSchema = z.object({
  triggerType: z.enum(['ODOMETER_INTERVAL', 'TIME_INTERVAL']),
  intervalKm: z.number().positive().optional(),
  intervalDays: z.number().int().positive().optional(),
  lastServiceOdometer: z.number().min(0).optional(),
  lastServiceDate: z.string().optional(),
});

// ─── Vehicles CRUD ────────────────────────────────────────────────────────────

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, type, region, depotId, q } = req.query as Record<string, string>;
  const db = req.tenantDb!;

  const vehicles = await db.vehicle.findMany({
    where: {
      ...(status && { status: status as VehicleStatus }),
      ...(type && { type }),
      ...(region && { region }),
      ...(depotId && { depotId }),
      ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { registrationNumber: { contains: q, mode: 'insensitive' } }] }),
    },
    include: { depot: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(vehicles);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({
    where: { id: req.params.id },
    include: { depot: true, documents: true, maintenanceSchedules: true },
  });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }
  res.json(vehicle);
});

router.post('/', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = vehicleSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const vehicle = await req.tenantDb!.vehicle.create({ data: { ...parsed.data, organizationId: req.user!.organizationId } });
  logAudit({ user: req.user!, entityType: 'Vehicle', entityId: vehicle.id, action: 'CREATE', after: vehicle as unknown as Record<string, unknown> });
  res.status(201).json(vehicle);
});

router.patch('/:id', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const before = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!before) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  const parsed = vehicleSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const vehicle = await req.tenantDb!.vehicle.update({ where: { id: req.params.id }, data: parsed.data });
  logAudit({ user: req.user!, entityType: 'Vehicle', entityId: vehicle.id, action: 'UPDATE', before: before as unknown as Record<string, unknown>, after: vehicle as unknown as Record<string, unknown> });
  res.json(vehicle);
});

router.delete('/:id', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }
  await req.tenantDb!.vehicle.delete({ where: { id: req.params.id } });
  logAudit({ user: req.user!, entityType: 'Vehicle', entityId: req.params.id, action: 'DELETE', before: vehicle as unknown as Record<string, unknown> });
  res.status(204).send();
});

// ─── Vehicle Documents ────────────────────────────────────────────────────────

router.get('/:id/documents', async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  const docs = await req.tenantDb!.vehicleDocument.findMany({
    where: { vehicleId: req.params.id },
    orderBy: { expiryDate: 'asc' },
  });
  res.json(docs);
});

router.post('/:id/documents', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  const parsed = documentSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const doc = await req.tenantDb!.vehicleDocument.create({
    data: {
      ...parsed.data,
      vehicleId: req.params.id,
      expiryDate: new Date(parsed.data.expiryDate),
      organizationId: req.user!.organizationId,
    },
  });
  res.status(201).json(doc);
});

// POST /vehicles/:id/documents/:docId/upload — file upload for document
router.post('/:id/documents/:docId/upload',
  requireRole(['FLEET_MANAGER']),
  upload.single('file'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }

    const doc = await req.tenantDb!.vehicleDocument.findFirst({ where: { id: req.params.docId, vehicleId: req.params.id } });
    if (!doc) { res.status(404).json({ error: 'Document not found' }); return; }

    const ext = path.extname(req.file.originalname);
    const filename = `${req.file.filename}${ext}`;
    const fs = await import('fs');
    fs.renameSync(req.file.path, path.join(getUploadDir(), filename));

    const updated = await req.tenantDb!.vehicleDocument.update({
      where: { id: doc.id },
      data: { fileUrl: getFileUrl(filename) },
    });
    res.json(updated);
  }
);

// ─── Maintenance Schedules ────────────────────────────────────────────────────

router.get('/:id/maintenance-schedule', async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  const schedules = await req.tenantDb!.maintenanceSchedule.findMany({ where: { vehicleId: req.params.id } });
  res.json(schedules);
});

router.post('/:id/maintenance-schedule', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: req.params.id } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const schedule = await req.tenantDb!.maintenanceSchedule.create({
    data: {
      ...parsed.data,
      vehicleId: req.params.id,
      organizationId: req.user!.organizationId,
      lastServiceDate: parsed.data.lastServiceDate ? new Date(parsed.data.lastServiceDate) : undefined,
    },
  });
  res.status(201).json(schedule);
});

router.patch('/:id/maintenance-schedule/:schedId', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const sched = await req.tenantDb!.maintenanceSchedule.findFirst({ where: { id: req.params.schedId, vehicleId: req.params.id } });
  if (!sched) { res.status(404).json({ error: 'Schedule not found' }); return; }

  const parsed = scheduleSchema.partial().extend({ isDue: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const updated = await req.tenantDb!.maintenanceSchedule.update({
    where: { id: sched.id },
    data: {
      ...parsed.data,
      lastServiceDate: parsed.data.lastServiceDate ? new Date(parsed.data.lastServiceDate) : undefined,
    },
  });
  res.json(updated);
});

export default router;
