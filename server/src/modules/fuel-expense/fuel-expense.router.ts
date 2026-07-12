import { Router, Response } from 'express';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { prisma } from '../../lib/prisma';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { logAudit } from '../../lib/audit';
import { getUploadDir, getFileUrl, ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from '../../lib/storage';

const upload = multer({
  dest: getUploadDir(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, PDF allowed'));
  },
});

// Avg fuel efficiency by vehicle type (km/L) — used for anomaly detection
const AVG_EFFICIENCY_BY_TYPE: Record<string, number> = {
  Truck: 4.5, Van: 8, Sedan: 14, Motorcycle: 35, Bus: 5, Other: 7,
};

// ─── Fuel Logs Router ─────────────────────────────────────────────────────────
export const fuelLogsRouter = Router();
fuelLogsRouter.use(authenticate);

const fuelLogSchema = z.object({
  vehicleId: z.string().min(1),
  tripId: z.string().optional(),
  liters: z.number().positive(),
  cost: z.number().positive(),
  date: z.string().optional(),
});

fuelLogsRouter.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { vehicleId } = req.query as Record<string, string>;
  const logs = await req.tenantDb!.fuelLog.findMany({
    where: { ...(vehicleId && { vehicleId }) },
    include: { vehicle: { select: { id: true, name: true, registrationNumber: true, type: true } } },
    orderBy: { date: 'desc' },
  });
  res.json(logs);
});

fuelLogsRouter.post('/', requireRole(['FLEET_MANAGER', 'DRIVER', 'FINANCIAL_ANALYST']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = fuelLogSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { vehicleId, tripId, liters, cost, date } = parsed.data;
  const vehicle = await req.tenantDb!.vehicle.findFirst({ where: { id: vehicleId } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }

  let isAnomaly = false;
  let expectedLiters: number | undefined;

  if (tripId) {
    const trip = await req.tenantDb!.trip.findFirst({ where: { id: tripId } });
    if (trip?.actualDistanceKm) {
      const avgEff = AVG_EFFICIENCY_BY_TYPE[vehicle.type] ?? 7;
      expectedLiters = trip.actualDistanceKm / avgEff;
      const deviation = Math.abs(liters - expectedLiters) / expectedLiters;
      if (deviation > 0.25) isAnomaly = true;
    }
  }

  const log = await req.tenantDb!.fuelLog.create({
    data: {
      vehicleId, liters, cost, isAnomaly,
      expectedLiters: expectedLiters ?? null,
      date: date ? new Date(date) : undefined,
      organizationId: req.user!.organizationId,
      ...(tripId && { tripId }),
    },
    include: { vehicle: { select: { id: true, name: true, registrationNumber: true } } },
  });

  logAudit({ user: req.user!, entityType: 'FuelLog', entityId: log.id, action: 'CREATE', after: { vehicleId, liters, cost, isAnomaly } });
  res.status(201).json(log);
});

fuelLogsRouter.post('/:id/receipt', upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }
  const log = await req.tenantDb!.fuelLog.findFirst({ where: { id: req.params.id } });
  if (!log) { res.status(404).json({ error: 'Fuel log not found' }); return; }

  const ext = path.extname(req.file.originalname);
  const filename = `${req.file.filename}${ext}`;
  fs.renameSync(req.file.path, path.join(getUploadDir(), filename));

  const updated = await req.tenantDb!.fuelLog.update({
    where: { id: log.id },
    data: { receiptUrl: getFileUrl(filename) },
  });
  res.json(updated);
});

// ─── Expenses Router ──────────────────────────────────────────────────────────
export const expensesRouter = Router();
expensesRouter.use(authenticate);

const expenseSchema = z.object({
  vehicleId: z.string().min(1),
  type: z.enum(['FUEL', 'TOLL', 'MAINTENANCE', 'OTHER']),
  amount: z.number().positive(),
  description: z.string().min(1),
  date: z.string().optional(),
});

expensesRouter.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { vehicleId, approvalStatus } = req.query as Record<string, string>;
  const expenses = await req.tenantDb!.expense.findMany({
    where: {
      ...(vehicleId && { vehicleId }),
      ...(approvalStatus && { approvalStatus: approvalStatus as never }),
    },
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      approvedBy: { select: { id: true, name: true } },
    },
    orderBy: { date: 'desc' },
  });
  res.json(expenses);
});

expensesRouter.post('/', requireRole(['FLEET_MANAGER', 'DRIVER', 'FINANCIAL_ANALYST']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const org = await prisma.organization.findUnique({ where: { id: req.user!.organizationId } });
  const threshold = org?.expenseApprovalThreshold ?? 10000;
  const approvalStatus = parsed.data.amount > threshold ? 'PENDING_APPROVAL' : 'NOT_REQUIRED';

  const expense = await req.tenantDb!.expense.create({
    data: {
      ...parsed.data,
      date: parsed.data.date ? new Date(parsed.data.date) : undefined,
      approvalStatus,
      organizationId: req.user!.organizationId,
    },
    include: { vehicle: { select: { id: true, name: true, registrationNumber: true } } },
  });

  logAudit({ user: req.user!, entityType: 'Expense', entityId: expense.id, action: 'CREATE', after: { amount: expense.amount, approvalStatus } });
  res.status(201).json(expense);
});

expensesRouter.patch('/:id/approve', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const expense = await req.tenantDb!.expense.findFirst({ where: { id: req.params.id } });
  if (!expense) { res.status(404).json({ error: 'Expense not found' }); return; }
  if (expense.approvalStatus !== 'PENDING_APPROVAL') {
    res.status(400).json({ error: `Cannot approve an expense with status ${expense.approvalStatus}` }); return;
  }
  const updated = await req.tenantDb!.expense.update({
    where: { id: expense.id },
    data: { approvalStatus: 'APPROVED', approvedByUserId: req.user!.userId },
    include: { vehicle: true, approvedBy: { select: { name: true } } },
  });
  logAudit({ user: req.user!, entityType: 'Expense', entityId: expense.id, action: 'STATUS_CHANGE', before: { approvalStatus: 'PENDING_APPROVAL' }, after: { approvalStatus: 'APPROVED' } });
  res.json(updated);
});

expensesRouter.patch('/:id/reject', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const expense = await req.tenantDb!.expense.findFirst({ where: { id: req.params.id } });
  if (!expense) { res.status(404).json({ error: 'Expense not found' }); return; }
  if (expense.approvalStatus !== 'PENDING_APPROVAL') {
    res.status(400).json({ error: `Cannot reject expense with status ${expense.approvalStatus}` }); return;
  }
  const updated = await req.tenantDb!.expense.update({
    where: { id: expense.id },
    data: { approvalStatus: 'REJECTED' },
  });
  logAudit({ user: req.user!, entityType: 'Expense', entityId: expense.id, action: 'STATUS_CHANGE', before: { approvalStatus: 'PENDING_APPROVAL' }, after: { approvalStatus: 'REJECTED' } });
  res.json(updated);
});

expensesRouter.post('/:id/receipt', upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }
  const expense = await req.tenantDb!.expense.findFirst({ where: { id: req.params.id } });
  if (!expense) { res.status(404).json({ error: 'Expense not found' }); return; }

  const ext = path.extname(req.file.originalname);
  const filename = `${req.file.filename}${ext}`;
  fs.renameSync(req.file.path, path.join(getUploadDir(), filename));

  const updated = await req.tenantDb!.expense.update({
    where: { id: expense.id },
    data: { receiptUrl: getFileUrl(filename) },
  });
  res.json(updated);
});

// ─── Operational Cost rollup ──────────────────────────────────────────────────
export const operationalCostRouter = Router();
operationalCostRouter.use(authenticate);

operationalCostRouter.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const [vehicles, fuelLogs, maintenanceLogs] = await Promise.all([
    db.vehicle.findMany({ select: { id: true, name: true, registrationNumber: true, type: true } }),
    db.fuelLog.findMany({ select: { vehicleId: true, cost: true } }),
    db.maintenanceLog.findMany({ select: { vehicleId: true, cost: true, status: true } }),
  ]);

  const costMap = new Map<string, { fuelCost: number; maintenanceCost: number }>();
  for (const v of vehicles) costMap.set(v.id, { fuelCost: 0, maintenanceCost: 0 });
  for (const f of fuelLogs) {
    const entry = costMap.get(f.vehicleId);
    if (entry) entry.fuelCost += f.cost;
  }
  for (const m of maintenanceLogs) {
    const entry = costMap.get(m.vehicleId);
    if (entry) entry.maintenanceCost += m.cost;
  }

  const result = vehicles.map(v => ({
    vehicleId: v.id,
    vehicleName: v.name,
    registrationNumber: v.registrationNumber,
    type: v.type,
    ...(costMap.get(v.id) ?? { fuelCost: 0, maintenanceCost: 0 }),
    totalOperationalCost: (costMap.get(v.id)?.fuelCost ?? 0) + (costMap.get(v.id)?.maintenanceCost ?? 0),
  }));

  res.json(result);
});

// Default export for backward compatibility — not used now
export default fuelLogsRouter;
