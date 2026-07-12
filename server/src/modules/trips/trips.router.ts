import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { logAudit } from '../../lib/audit';
import { TripStatus } from '@prisma/client';

const router = Router();
router.use(authenticate);

const stopSchema = z.object({
  location: z.string().min(1),
  plannedArrival: z.string().optional(),
});

const createTripSchema = z.object({
  source: z.string().optional(),
  destination: z.string().optional(),
  stops: z.array(stopSchema).optional(),
  vehicleId: z.string().min(1),
  driverId: z.string().min(1),
  cargoWeightKg: z.number().positive(),
  plannedDistanceKm: z.number().positive(),
  revenueAmount: z.number().min(0).optional(),
});

const completeSchema = z.object({
  actualDistanceKm: z.number().positive(),
  fuelConsumedLiters: z.number().positive(),
  podPhotoUrl: z.string().optional(),
  podSigneeName: z.string().optional(),
});

function isSameDay(d1: Date, d2: Date) {
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
}

// ─── List / Get ───────────────────────────────────────────────────────────────

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, q } = req.query as Record<string, string>;
  const db = req.tenantDb!;
  const user = req.user!;

  // Drivers only see their own trips
  let driverFilter = {};
  if (user.role === 'DRIVER') {
    const driver = await db.driver.findFirst({ where: { userId: user.userId } });
    if (driver) driverFilter = { driverId: driver.id };
    else { res.json([]); return; }
  }

  const trips = await db.trip.findMany({
    where: {
      ...driverFilter,
      ...(status && { status: status as TripStatus }),
      ...(q && { OR: [{ source: { contains: q, mode: 'insensitive' } }, { destination: { contains: q, mode: 'insensitive' } }] }),
    },
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      driver: { select: { id: true, name: true, licenseNumber: true } },
      stops: { orderBy: { sequenceOrder: 'asc' } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(trips);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const trip = await req.tenantDb!.trip.findFirst({
    where: { id: req.params.id },
    include: {
      vehicle: true, driver: true, fuelLogs: true,
      stops: { orderBy: { sequenceOrder: 'asc' } },
    },
  });
  if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
  res.json(trip);
});

// ─── Create ───────────────────────────────────────────────────────────────────

router.post('/', requireRole(['FLEET_MANAGER', 'DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = createTripSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { vehicleId, driverId, cargoWeightKg, stops, ...rest } = parsed.data;
  const db = req.tenantDb!;
  const user = req.user!;

  // Rule 2: Vehicle must be AVAILABLE
  const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId } });
  if (!vehicle) { res.status(404).json({ error: 'Vehicle not found' }); return; }
  if (vehicle.status !== 'AVAILABLE') {
    res.status(400).json({ error: `Vehicle is ${vehicle.status} — cannot be assigned` }); return;
  }

  // Rule 5: Cargo weight
  if (cargoWeightKg > vehicle.maxLoadCapacityKg) {
    res.status(400).json({ error: `Cargo (${cargoWeightKg}kg) exceeds vehicle capacity (${vehicle.maxLoadCapacityKg}kg)` }); return;
  }

  // Rule 3 & 4: Driver checks
  const driver = await db.driver.findFirst({ where: { id: driverId } });
  if (!driver) { res.status(404).json({ error: 'Driver not found' }); return; }
  if (driver.status === 'SUSPENDED') { res.status(400).json({ error: 'Driver is suspended' }); return; }
  if (driver.status === 'ON_TRIP') { res.status(400).json({ error: 'Driver is already on a trip' }); return; }
  if (new Date(driver.licenseExpiryDate) < new Date()) { res.status(400).json({ error: 'Driver license has expired' }); return; }

  // Fetch org for ETA calculation
  const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
  const plannedEtaHours = parsed.data.plannedDistanceKm / (org?.avgSpeedKmh ?? 60);

  const trip = await prisma.$transaction(async (tx) => {
    const newTrip = await tx.trip.create({
      data: {
        ...rest,
        vehicleId,
        driverId,
        cargoWeightKg,
        status: 'DRAFT',
        organizationId: user.organizationId,
        plannedEtaHours,
      },
    });

    // Create TripStops if provided
    if (stops && stops.length > 0) {
      await tx.tripStop.createMany({
        data: stops.map((s, i) => ({
          tripId: newTrip.id,
          sequenceOrder: i + 1,
          location: s.location,
          plannedArrival: s.plannedArrival ? new Date(s.plannedArrival) : undefined,
        })),
      });
    }

    return newTrip;
  });

  logAudit({ user, entityType: 'Trip', entityId: trip.id, action: 'CREATE', after: trip as unknown as Record<string, unknown> });
  res.status(201).json(trip);
});

// ─── Dispatch ─────────────────────────────────────────────────────────────────

router.patch('/:id/dispatch', requireRole(['FLEET_MANAGER', 'DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = req.tenantDb!;
  const user = req.user!;

  const trip = await db.trip.findFirst({
    where: { id: req.params.id },
    include: { vehicle: true, driver: true },
  });
  if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
  if (trip.status !== 'DRAFT') { res.status(400).json({ error: `Cannot dispatch a ${trip.status} trip` }); return; }
  if (trip.vehicle.status !== 'AVAILABLE') { res.status(400).json({ error: `Vehicle is ${trip.vehicle.status}` }); return; }
  if (trip.driver.status === 'SUSPENDED' || trip.driver.status === 'ON_TRIP') {
    res.status(400).json({ error: `Driver is ${trip.driver.status}` }); return;
  }
  if (new Date(trip.driver.licenseExpiryDate) < new Date()) { res.status(400).json({ error: 'Driver license expired' }); return; }

  // Feature 6: Duty-hour limit check (check-on-read)
  const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
  const today = new Date();
  let dutyHours = trip.driver.dailyDutyHoursUsed;
  if (!trip.driver.lastDutyResetDate || !isSameDay(new Date(trip.driver.lastDutyResetDate), today)) {
    dutyHours = 0; // Reset for new day
  }
  if (dutyHours >= (org?.maxDailyDutyHours ?? 10)) {
    res.status(400).json({ error: `Driver has already logged ${dutyHours.toFixed(1)}h today (limit: ${org?.maxDailyDutyHours}h)` }); return;
  }

  const [updatedTrip] = await prisma.$transaction([
    prisma.trip.update({
      where: { id: trip.id },
      data: { status: 'DISPATCHED', dispatchedAt: new Date() },
      include: { vehicle: true, driver: true, stops: { orderBy: { sequenceOrder: 'asc' } } },
    }),
    prisma.vehicle.update({ where: { id: trip.vehicleId }, data: { status: 'ON_TRIP' } }),
    prisma.driver.update({
      where: { id: trip.driverId },
      data: {
        status: 'ON_TRIP',
        // Reset duty hours if new day
        dailyDutyHoursUsed: dutyHours,
        lastDutyResetDate: today,
      },
    }),
  ]);

  logAudit({ user, entityType: 'Trip', entityId: trip.id, action: 'STATUS_CHANGE', before: { status: 'DRAFT' }, after: { status: 'DISPATCHED' } });
  res.json(updatedTrip);
});

// ─── Complete ─────────────────────────────────────────────────────────────────

router.patch('/:id/complete', requireRole(['FLEET_MANAGER', 'DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = completeSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const db = req.tenantDb!;
  const user = req.user!;
  const trip = await db.trip.findFirst({ where: { id: req.params.id }, include: { vehicle: true, driver: true } });
  if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
  if (trip.status !== 'DISPATCHED') { res.status(400).json({ error: `Cannot complete a ${trip.status} trip` }); return; }

  const { actualDistanceKm, fuelConsumedLiters, podPhotoUrl, podSigneeName } = parsed.data;
  const completedAt = new Date();
  const dispatchedAt = trip.dispatchedAt ?? completedAt;
  const durationHours = (completedAt.getTime() - dispatchedAt.getTime()) / (1000 * 60 * 60);

  // Feature 7: SLA/delay flag
  const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
  const threshold = 1 + (org?.etaDelayThresholdPct ?? 20) / 100;
  const isDelayed = trip.plannedEtaHours != null && durationHours > trip.plannedEtaHours * threshold;

  // Feature 6: Increment duty hours
  const today = new Date();
  const driver = trip.driver;
  let currentDutyHours = driver.dailyDutyHoursUsed;
  if (!driver.lastDutyResetDate || !isSameDay(new Date(driver.lastDutyResetDate), today)) {
    currentDutyHours = 0;
  }
  const newDutyHours = currentDutyHours + durationHours;

  const [updatedTrip] = await prisma.$transaction([
    prisma.trip.update({
      where: { id: trip.id },
      data: {
        status: 'COMPLETED', completedAt, actualDistanceKm, fuelConsumedLiters,
        isDelayed, podPhotoUrl, podSigneeName,
      },
      include: { vehicle: true, driver: true, stops: { orderBy: { sequenceOrder: 'asc' } } },
    }),
    prisma.vehicle.update({
      where: { id: trip.vehicleId },
      data: { status: 'AVAILABLE', odometerKm: { increment: actualDistanceKm } },
    }),
    prisma.driver.update({
      where: { id: trip.driverId },
      data: { status: 'AVAILABLE', dailyDutyHoursUsed: newDutyHours, lastDutyResetDate: today },
    }),
  ]);

  // Feature 3: Check maintenance schedules for this vehicle
  const updatedVehicle = await prisma.vehicle.findUnique({ where: { id: trip.vehicleId } });
  const schedules = await prisma.maintenanceSchedule.findMany({
    where: { vehicleId: trip.vehicleId, organizationId: user.organizationId },
  });

  for (const sched of schedules) {
    let isDue = false;
    if (sched.triggerType === 'ODOMETER_INTERVAL' && sched.intervalKm && updatedVehicle) {
      const lastOdo = sched.lastServiceOdometer ?? 0;
      if (updatedVehicle.odometerKm - lastOdo >= sched.intervalKm) isDue = true;
    } else if (sched.triggerType === 'TIME_INTERVAL' && sched.intervalDays && sched.lastServiceDate) {
      const daysSince = (Date.now() - new Date(sched.lastServiceDate).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince >= sched.intervalDays) isDue = true;
    }
    if (isDue && !sched.isDue) {
      await prisma.maintenanceSchedule.update({ where: { id: sched.id }, data: { isDue: true } });
      await prisma.vehicle.update({ where: { id: trip.vehicleId }, data: { maintenanceDueFlag: true } });
    }
  }

  logAudit({ user, entityType: 'Trip', entityId: trip.id, action: 'STATUS_CHANGE', before: { status: 'DISPATCHED' }, after: { status: 'COMPLETED', isDelayed } });
  res.json(updatedTrip);
});

// ─── Cancel ───────────────────────────────────────────────────────────────────

router.patch('/:id/cancel', requireRole(['FLEET_MANAGER', 'DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const trip = await req.tenantDb!.trip.findFirst({ where: { id: req.params.id } });
  if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
  if (trip.status !== 'DISPATCHED' && trip.status !== 'DRAFT') {
    res.status(400).json({ error: `Cannot cancel a ${trip.status} trip` }); return;
  }

  let updatedTrip;
  if (trip.status === 'DISPATCHED') {
    const [t] = await prisma.$transaction([
      prisma.trip.update({ where: { id: trip.id }, data: { status: 'CANCELLED', cancelledAt: new Date() }, include: { vehicle: true, driver: true } }),
      prisma.vehicle.update({ where: { id: trip.vehicleId }, data: { status: 'AVAILABLE' } }),
      prisma.driver.update({ where: { id: trip.driverId }, data: { status: 'AVAILABLE' } }),
    ]);
    updatedTrip = t;
  } else {
    updatedTrip = await prisma.trip.update({ where: { id: trip.id }, data: { status: 'CANCELLED', cancelledAt: new Date() }, include: { vehicle: true, driver: true } });
  }

  logAudit({ user: req.user!, entityType: 'Trip', entityId: trip.id, action: 'STATUS_CHANGE', before: { status: trip.status }, after: { status: 'CANCELLED' } });
  res.json(updatedTrip);
});

// ─── Trip Stop — arrive ───────────────────────────────────────────────────────

router.patch('/:id/stops/:stopId/arrive', requireRole(['FLEET_MANAGER', 'DRIVER']), async (req: AuthRequest, res: Response): Promise<void> => {
  const trip = await req.tenantDb!.trip.findFirst({ where: { id: req.params.id } });
  if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
  if (trip.status !== 'DISPATCHED') { res.status(400).json({ error: 'Trip must be DISPATCHED to mark stops' }); return; }

  const stop = await prisma.tripStop.findFirst({ where: { id: req.params.stopId, tripId: trip.id } });
  if (!stop) { res.status(404).json({ error: 'Stop not found' }); return; }

  const updated = await prisma.tripStop.update({
    where: { id: stop.id },
    data: { status: 'ARRIVED', actualArrival: new Date() },
  });
  res.json(updated);
});

export default router;
