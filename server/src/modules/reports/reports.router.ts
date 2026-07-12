import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const router = Router();
router.use(authenticate);

// ─── Role Dashboards ─────────────────────────────────────────────────────────

// GET /dashboard/kpis — Fleet Manager (alias for org dashboard)
router.get('/kpis', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const { depotId } = req.query as { depotId?: string };
  const depotFilter = depotId ? { depotId } : {};

  const [vehicles, drivers, trips, openMaintenance, pendingExpenses, expiringDocs, maintenanceDue, fuelAnomalies] = await Promise.all([
    db.vehicle.findMany({ where: depotFilter }),
    db.driver.findMany({ where: depotFilter }),
    db.trip.findMany({ where: { status: { in: ['DRAFT', 'DISPATCHED'] } } }),
    db.maintenanceLog.findMany({ where: { status: 'OPEN' } }),
    db.expense.findMany({ where: { approvalStatus: 'PENDING_APPROVAL' } }),
    db.vehicleDocument.findMany({ where: { expiryDate: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } } }),
    db.maintenanceSchedule.findMany({ where: { isDue: true } }),
    db.fuelLog.findMany({ where: { isAnomaly: true } }),
  ]);

  const activeVehicles = vehicles.filter(v => v.status !== 'RETIRED');
  const onTrip = vehicles.filter(v => v.status === 'ON_TRIP');

  res.json({
    totalVehicles: vehicles.length,
    availableVehicles: vehicles.filter(v => v.status === 'AVAILABLE').length,
    onTripVehicles: onTrip.length,
    inShopVehicles: vehicles.filter(v => v.status === 'IN_SHOP').length,
    retiredVehicles: vehicles.filter(v => v.status === 'RETIRED').length,
    activeVehicles: activeVehicles.length,
    activeTrips: trips.filter(t => t.status === 'DISPATCHED').length,
    pendingTrips: trips.filter(t => t.status === 'DRAFT').length,
    driversOnDuty: drivers.filter(d => d.status === 'ON_TRIP').length,
    totalDrivers: drivers.length,
    fleetUtilization: activeVehicles.length > 0 ? Math.round((onTrip.length / activeVehicles.length) * 100) : 0,
    openMaintenanceLogs: openMaintenance.length,
    pendingExpenses: pendingExpenses.length,
    expiringDocuments: expiringDocs.length,
    maintenanceDue: maintenanceDue.length,
    fuelAnomalies: fuelAnomalies.length,
  });
});

// GET /dashboard/driver — Driver's own view
router.get('/driver', requireRole(['DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const user = req.user!;

  const driver = await db.driver.findFirst({
    where: { userId: user.userId },
    include: { depot: true },
  });

  if (!driver) { res.status(404).json({ error: 'Driver profile not found' }); return; }

  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [currentTrip, tripsThisWeek, fuelThisMonth] = await Promise.all([
    db.trip.findFirst({
      where: { driverId: driver.id, status: 'DISPATCHED' },
      include: { vehicle: true, stops: { orderBy: { sequenceOrder: 'asc' } } },
    }),
    db.trip.findMany({
      where: { driverId: driver.id, createdAt: { gte: weekStart } },
    }),
    db.fuelLog.findMany({
      where: { date: { gte: monthStart } },
    }),
  ]);

  const completedThisWeek = tripsThisWeek.filter(t => t.status === 'COMPLETED');
  const totalDistThisWeek = completedThisWeek.reduce((s, t) => s + (t.actualDistanceKm ?? 0), 0);

  res.json({
    driver: {
      id: driver.id, name: driver.name, status: driver.status,
      licenseExpiryDate: driver.licenseExpiryDate,
      safetyScore: driver.safetyScore,
      dailyDutyHoursUsed: driver.dailyDutyHoursUsed,
      depot: driver.depot,
    },
    currentTrip,
    tripsThisWeek: tripsThisWeek.length,
    completedThisWeek: completedThisWeek.length,
    totalDistanceThisWeek: totalDistThisWeek,
    fuelCostThisMonth: fuelThisMonth.reduce((s, f) => s + f.cost, 0),
    fuelLitersThisMonth: fuelThisMonth.reduce((s, f) => s + f.liters, 0),
  });
});

// GET /dashboard/finance — Financial Analyst view
router.get('/finance', requireRole(['FINANCIAL_ANALYST', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [fuelLogs, expenses, maintenanceLogs, vehicles, pendingExpenses] = await Promise.all([
    db.fuelLog.findMany({ where: { date: { gte: monthStart } }, include: { vehicle: { select: { name: true, type: true } } } }),
    db.expense.findMany({
      where: { date: { gte: monthStart }, approvalStatus: { in: ['APPROVED', 'NOT_REQUIRED'] } },
      include: { vehicle: { select: { id: true, name: true } } },
    }),
    db.maintenanceLog.findMany({ where: { openedAt: { gte: monthStart } } }),
    db.vehicle.findMany({ select: { id: true, name: true, registrationNumber: true } }),
    db.expense.findMany({ where: { approvalStatus: 'PENDING_APPROVAL' } }),
  ]);

  const totalFuel = fuelLogs.reduce((s, f) => s + f.cost, 0);
  const totalMaintenance = maintenanceLogs.reduce((s, m) => s + m.cost, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalOpCost = totalFuel + totalMaintenance + totalExpenses;

  // Cost by category
  const byCategory = {
    fuel: totalFuel,
    maintenance: totalMaintenance,
    toll: expenses.filter(e => e.type === 'TOLL').reduce((s, e) => s + e.amount, 0),
    other: expenses.filter(e => e.type === 'OTHER').reduce((s, e) => s + e.amount, 0),
  };

  // Top 5 expensive vehicles
  const vehicleCosts = new Map<string, { name: string; cost: number }>();
  for (const v of vehicles) vehicleCosts.set(v.id, { name: v.name, cost: 0 });
  for (const f of fuelLogs) {
    const v = vehicleCosts.get(f.vehicleId);
    if (v) v.cost += f.cost;
  }
  for (const e of expenses) {
    const v = vehicleCosts.get(e.vehicleId);
    if (v) v.cost += e.amount;
  }
  const top5 = [...vehicleCosts.entries()]
    .map(([id, { name, cost }]) => ({ id, name, cost }))
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 5);

  res.json({
    period: { start: monthStart, end: now },
    totalOpCost,
    byCategory,
    top5ExpensiveVehicles: top5,
    pendingApprovals: pendingExpenses.length,
    totalFuelLiters: fuelLogs.reduce((s, f) => s + f.liters, 0),
  });
});

// GET /dashboard/safety — Safety Officer view
router.get('/safety', requireRole(['SAFETY_OFFICER', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const org = await (await import('../../lib/prisma')).prisma.organization.findUnique({
    where: { id: req.user!.organizationId },
  });

  const threshold = org?.safetyScoreThreshold ?? 60;
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [drivers, suspended] = await Promise.all([
    db.driver.findMany({ include: { depot: { select: { name: true } } } }),
    db.driver.findMany({ where: { status: 'SUSPENDED' } }),
  ]);

  const expiringLicenses = drivers.filter(d => new Date(d.licenseExpiryDate) <= in30Days && d.status !== 'SUSPENDED');
  const belowThreshold = drivers.filter(d => d.safetyScore < threshold);
  const avgScore = drivers.length > 0 ? drivers.reduce((s, d) => s + d.safetyScore, 0) / drivers.length : 0;

  res.json({
    totalDrivers: drivers.length,
    suspendedDrivers: suspended.length,
    expiringLicenses: expiringLicenses.length,
    expiringLicenseList: expiringLicenses.map(d => ({
      id: d.id, name: d.name, licenseExpiryDate: d.licenseExpiryDate, safetyScore: d.safetyScore,
    })),
    belowThresholdCount: belowThreshold.length,
    safetyScoreThreshold: threshold,
    avgSafetyScore: Math.round(avgScore * 10) / 10,
    belowThresholdDrivers: belowThreshold.map(d => ({ id: d.id, name: d.name, safetyScore: d.safetyScore })),
  });
});

// ─── Reports ──────────────────────────────────────────────────────────────────

// GET /reports/fuel-efficiency
router.get('/fuel-efficiency', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const trips = await db.trip.findMany({
    where: { status: 'COMPLETED', fuelConsumedLiters: { gt: 0 }, actualDistanceKm: { gt: 0 } },
    include: { vehicle: { select: { name: true, type: true, registrationNumber: true } } },
    orderBy: { completedAt: 'desc' },
    take: 50,
  });

  res.json(trips.map(t => ({
    tripId: t.id,
    vehicleName: t.vehicle.name,
    vehicleType: t.vehicle.type,
    registrationNumber: t.vehicle.registrationNumber,
    actualDistanceKm: t.actualDistanceKm,
    fuelConsumedLiters: t.fuelConsumedLiters,
    fuelEfficiency: t.fuelConsumedLiters && t.actualDistanceKm ? t.actualDistanceKm / t.fuelConsumedLiters : null,
    completedAt: t.completedAt,
    isDelayed: t.isDelayed,
  })));
});

// GET /reports/utilization
router.get('/utilization', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const [vehicles, trips] = await Promise.all([
    db.vehicle.findMany({ include: { depot: { select: { name: true } } } }),
    db.trip.findMany({ where: { status: 'COMPLETED' }, select: { vehicleId: true, actualDistanceKm: true } }),
  ]);

  const distMap = new Map<string, number>();
  const countMap = new Map<string, number>();
  for (const t of trips) {
    distMap.set(t.vehicleId, (distMap.get(t.vehicleId) ?? 0) + (t.actualDistanceKm ?? 0));
    countMap.set(t.vehicleId, (countMap.get(t.vehicleId) ?? 0) + 1);
  }

  res.json(vehicles.map(v => ({
    vehicleId: v.id, vehicleName: v.name, registrationNumber: v.registrationNumber,
    status: v.status, region: v.region, depot: v.depot?.name,
    totalTrips: countMap.get(v.id) ?? 0,
    totalDistanceKm: distMap.get(v.id) ?? 0,
  })));
});

// GET /reports/operational-cost
router.get('/operational-cost', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const [vehicles, fuelLogs, maintenanceLogs] = await Promise.all([
    db.vehicle.findMany(),
    db.fuelLog.findMany({ select: { vehicleId: true, cost: true } }),
    db.maintenanceLog.findMany({ select: { vehicleId: true, cost: true } }),
  ]);

  const costMap = new Map<string, { fuelCost: number; maintenanceCost: number }>();
  for (const v of vehicles) costMap.set(v.id, { fuelCost: 0, maintenanceCost: 0 });
  for (const f of fuelLogs) { const e = costMap.get(f.vehicleId); if (e) e.fuelCost += f.cost; }
  for (const m of maintenanceLogs) { const e = costMap.get(m.vehicleId); if (e) e.maintenanceCost += m.cost; }

  res.json(vehicles.map(v => ({
    vehicleId: v.id, vehicleName: v.name, registrationNumber: v.registrationNumber,
    type: v.type, region: v.region,
    ...(costMap.get(v.id) ?? { fuelCost: 0, maintenanceCost: 0 }),
    totalOperationalCost: (costMap.get(v.id)?.fuelCost ?? 0) + (costMap.get(v.id)?.maintenanceCost ?? 0),
  })));
});

// GET /reports/roi
router.get('/roi', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const [vehicles, trips, fuelLogs, maintenanceLogs] = await Promise.all([
    db.vehicle.findMany(),
    db.trip.findMany({ where: { status: 'COMPLETED' }, select: { vehicleId: true, revenueAmount: true } }),
    db.fuelLog.findMany({ select: { vehicleId: true, cost: true } }),
    db.maintenanceLog.findMany({ select: { vehicleId: true, cost: true } }),
  ]);

  const revMap = new Map<string, number>();
  const fuelMap = new Map<string, number>();
  const maintMap = new Map<string, number>();
  for (const t of trips) revMap.set(t.vehicleId, (revMap.get(t.vehicleId) ?? 0) + t.revenueAmount);
  for (const f of fuelLogs) fuelMap.set(f.vehicleId, (fuelMap.get(f.vehicleId) ?? 0) + f.cost);
  for (const m of maintenanceLogs) maintMap.set(m.vehicleId, (maintMap.get(m.vehicleId) ?? 0) + m.cost);

  res.json(vehicles.map(v => {
    const revenue = revMap.get(v.id) ?? 0;
    const fuel = fuelMap.get(v.id) ?? 0;
    const maint = maintMap.get(v.id) ?? 0;
    const profit = revenue - fuel - maint;
    return {
      vehicleId: v.id, vehicleName: v.name, registrationNumber: v.registrationNumber,
      acquisitionCost: v.acquisitionCost, totalRevenue: revenue,
      fuelCost: fuel, maintenanceCost: maint, profit,
      roi: v.acquisitionCost > 0 ? Math.round((profit / v.acquisitionCost) * 10000) / 100 : 0,
    };
  }));
});

// ─── Role-specific reports ────────────────────────────────────────────────────

// GET /reports/driver/trip-history (Driver: own trips only)
router.get('/driver/trip-history', requireRole(['DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const driver = await db.driver.findFirst({ where: { userId: req.user!.userId } });
  if (!driver) { res.status(404).json({ error: 'Driver profile not found' }); return; }

  const trips = await db.trip.findMany({
    where: { driverId: driver.id },
    include: { vehicle: { select: { name: true, registrationNumber: true } }, stops: { orderBy: { sequenceOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(trips);
});

// GET /reports/driver/fuel-efficiency (Driver: own trips)
router.get('/driver/fuel-efficiency', requireRole(['DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const driver = await db.driver.findFirst({ where: { userId: req.user!.userId } });
  if (!driver) { res.status(404).json({ error: 'Driver profile not found' }); return; }

  const trips = await db.trip.findMany({
    where: { driverId: driver.id, status: 'COMPLETED', fuelConsumedLiters: { gt: 0 }, actualDistanceKm: { gt: 0 } },
    include: { vehicle: { select: { name: true, type: true } } },
    orderBy: { completedAt: 'desc' },
    take: 30,
  });

  res.json(trips.map(t => ({
    tripId: t.id,
    source: t.source, destination: t.destination,
    vehicleName: t.vehicle.name,
    actualDistanceKm: t.actualDistanceKm,
    fuelConsumedLiters: t.fuelConsumedLiters,
    fuelEfficiency: t.fuelConsumedLiters && t.actualDistanceKm ? t.actualDistanceKm / t.fuelConsumedLiters : null,
    completedAt: t.completedAt,
    isDelayed: t.isDelayed,
  })));
});

// GET /reports/expense-breakdown (Finance/Fleet Manager)
router.get('/expense-breakdown', requireRole(['FINANCIAL_ANALYST', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const expenses = await db.expense.findMany({
    where: { approvalStatus: { in: ['APPROVED', 'NOT_REQUIRED'] } },
    include: { vehicle: { select: { name: true, type: true } } },
  });

  const byType: Record<string, number> = {};
  const byVehicleType: Record<string, number> = {};
  for (const e of expenses) {
    byType[e.type] = (byType[e.type] ?? 0) + e.amount;
    byVehicleType[e.vehicle.type] = (byVehicleType[e.vehicle.type] ?? 0) + e.amount;
  }

  res.json({ total: expenses.reduce((s, e) => s + e.amount, 0), byType, byVehicleType, count: expenses.length });
});

// GET /reports/fuel-cost-trend (Finance/Fleet Manager)
router.get('/fuel-cost-trend', requireRole(['FINANCIAL_ANALYST', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const logs = await db.fuelLog.findMany({ orderBy: { date: 'asc' } });

  // Group by month
  const byMonth: Record<string, { cost: number; liters: number }> = {};
  for (const l of logs) {
    const key = `${new Date(l.date).getFullYear()}-${String(new Date(l.date).getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) byMonth[key] = { cost: 0, liters: 0 };
    byMonth[key].cost += l.cost;
    byMonth[key].liters += l.liters;
  }

  res.json(Object.entries(byMonth).map(([month, data]) => ({ month, ...data })));
});

// GET /reports/driver-compliance (Safety Officer/Fleet Manager)
router.get('/driver-compliance', requireRole(['SAFETY_OFFICER', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const drivers = await db.driver.findMany({
    include: { safetyScoreHistories: { orderBy: { changedAt: 'desc' }, take: 1 } },
  });

  const now = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  res.json(drivers.map(d => ({
    id: d.id, name: d.name, status: d.status,
    licenseExpiryDate: d.licenseExpiryDate,
    licenseExpired: new Date(d.licenseExpiryDate) < now,
    licenseExpiringSoon: new Date(d.licenseExpiryDate) <= in30Days && new Date(d.licenseExpiryDate) > now,
    safetyScore: d.safetyScore,
    dailyDutyHoursUsed: d.dailyDutyHoursUsed,
  })));
});

// GET /reports/safety-score-trend (Safety Officer)
router.get('/safety-score-trend', requireRole(['SAFETY_OFFICER', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const { driverId } = req.query as { driverId?: string };

  const histories = await db.safetyScoreHistory.findMany({
    where: { ...(driverId && { driverId }) },
    include: { driver: { select: { name: true } }, changedBy: { select: { name: true } } },
    orderBy: { changedAt: 'desc' },
    take: 100,
  });
  res.json(histories);
});

// GET /reports/incidents-suspensions (Safety Officer)
router.get('/incidents-suspensions', requireRole(['SAFETY_OFFICER', 'FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const suspended = await db.driver.findMany({ where: { status: 'SUSPENDED' } });
  const audits = await db.auditLog.findMany({
    where: { entityType: 'Driver', action: 'STATUS_CHANGE' },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ suspendedDrivers: suspended, statusChangeHistory: audits });
});

// GET /reports/export?report=...
router.get('/export', async (req: AuthRequest, res: Response): Promise<void> => {
  const { report } = req.query as { report?: string };
  const db = req.tenantDb!;

  let rows: Record<string, unknown>[] = [];
  let filename = 'report.csv';

  if (report === 'fuel-efficiency') {
    const trips = await db.trip.findMany({
      where: { status: 'COMPLETED', fuelConsumedLiters: { gt: 0 } },
      include: { vehicle: { select: { name: true, registrationNumber: true } } },
    });
    rows = trips.map(t => ({
      trip_id: t.id, vehicle: t.vehicle.name, reg: t.vehicle.registrationNumber,
      distance_km: t.actualDistanceKm, liters: t.fuelConsumedLiters,
      efficiency_kmpl: t.fuelConsumedLiters && t.actualDistanceKm ? (t.actualDistanceKm / t.fuelConsumedLiters).toFixed(2) : '',
      completed_at: t.completedAt, delayed: t.isDelayed,
    }));
    filename = 'fuel-efficiency.csv';
  } else if (report === 'utilization') {
    const vehicles = await db.vehicle.findMany();
    const trips = await db.trip.findMany({ where: { status: 'COMPLETED' }, select: { vehicleId: true, actualDistanceKm: true } });
    const distMap = new Map<string, number>();
    const countMap = new Map<string, number>();
    for (const t of trips) {
      distMap.set(t.vehicleId, (distMap.get(t.vehicleId) ?? 0) + (t.actualDistanceKm ?? 0));
      countMap.set(t.vehicleId, (countMap.get(t.vehicleId) ?? 0) + 1);
    }
    rows = vehicles.map(v => ({ id: v.id, name: v.name, reg: v.registrationNumber, status: v.status, trips: countMap.get(v.id) ?? 0, distance_km: distMap.get(v.id) ?? 0 }));
    filename = 'utilization.csv';
  } else if (report === 'operational-cost') {
    const vehicles = await db.vehicle.findMany();
    const fuelLogs = await db.fuelLog.findMany({ select: { vehicleId: true, cost: true } });
    const maint = await db.maintenanceLog.findMany({ select: { vehicleId: true, cost: true } });
    const costMap = new Map<string, { f: number; m: number }>();
    for (const v of vehicles) costMap.set(v.id, { f: 0, m: 0 });
    for (const f of fuelLogs) { const e = costMap.get(f.vehicleId); if (e) e.f += f.cost; }
    for (const m of maint) { const e = costMap.get(m.vehicleId); if (e) e.m += m.cost; }
    rows = vehicles.map(v => ({ id: v.id, name: v.name, reg: v.registrationNumber, fuel_cost: costMap.get(v.id)?.f ?? 0, maint_cost: costMap.get(v.id)?.m ?? 0, total: (costMap.get(v.id)?.f ?? 0) + (costMap.get(v.id)?.m ?? 0) }));
    filename = 'operational-cost.csv';
  } else if (report === 'roi') {
    const vehicles = await db.vehicle.findMany();
    const trips = await db.trip.findMany({ where: { status: 'COMPLETED' }, select: { vehicleId: true, revenueAmount: true } });
    const revMap = new Map<string, number>();
    for (const t of trips) revMap.set(t.vehicleId, (revMap.get(t.vehicleId) ?? 0) + t.revenueAmount);
    rows = vehicles.map(v => {
      const rev = revMap.get(v.id) ?? 0;
      const roi = v.acquisitionCost > 0 ? ((rev / v.acquisitionCost) * 100).toFixed(2) : '0';
      return { id: v.id, name: v.name, reg: v.registrationNumber, acquisition_cost: v.acquisitionCost, revenue: rev, roi_pct: roi };
    });
    filename = 'roi.csv';
  } else {
    res.status(400).json({ error: 'Unknown report type. Use: fuel-efficiency, utilization, operational-cost, roi' }); return;
  }

  if (rows.length === 0) { res.json([]); return; }
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

// GET /audit-logs — Fleet Manager only
// GET /audit-logs — Fleet Manager only (mounted at /audit-logs in app.ts)
router.get('/', requireRole(['FLEET_MANAGER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const { entityType, action, page = '1', limit = '50' } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [logs, total] = await Promise.all([
    req.tenantDb!.auditLog.findMany({
      where: {
        ...(entityType && { entityType }),
        ...(action && { action }),
      },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: parseInt(limit),
    }),
    req.tenantDb!.auditLog.count({
      where: {
        ...(entityType && { entityType }),
        ...(action && { action }),
      },
    }),
  ]);

  res.json({ logs, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
});

export default router;
