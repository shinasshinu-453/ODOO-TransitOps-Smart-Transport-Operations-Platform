# TransitOps — Implementation Checklist

## Phase 0: Schema Finalization ✅
- [x] Organization (id, name, slug, subscriptionStatus, expenseApprovalThreshold, maxDailyDutyHours, etaDelayThresholdPct, safetyScoreThreshold, avgSpeedKmh)
- [x] Depot (id, organizationId, name, region, address)
- [x] Every entity gets organizationId FK (Vehicle, Driver, Trip, MaintenanceLog, FuelLog, Expense, User, VehicleDocument, MaintenanceSchedule, TripStop, SafetyScoreHistory, AuditLog)
- [x] Vehicle, Driver get depotId FK
- [x] TripStop (id, tripId, sequenceOrder, location, plannedArrival, actualArrival, status)
- [x] SafetyScoreHistory (id, driverId, score, reason, changedByUserId, organizationId)
- [x] MaintenanceSchedule (id, vehicleId, triggerType, intervalKm, intervalDays, lastServiceOdometer, lastServiceDate, isDue)
- [x] Trip: add plannedEtaHours, isDelayed, cancelledAt, podPhotoUrl, podSigneeName, revenueAmount
- [x] FuelLog: add isAnomaly, expectedLiters, receiptUrl
- [x] Expense: add approvalStatus, approvedByUserId, receiptUrl
- [x] Clean squashed migration via `prisma db push`

## Phase 1: Core Multi-Tenancy ✅
- [x] tenantPrisma.ts — extension that auto-injects `organizationId` on all operations
- [x] findUnique redirect to findFirst (bypass compound unique constraint errors)
- [x] Auth middleware attaches `req.tenantDb` per-request
- [x] JWT payload includes organizationId, orgName, role
- [x] CORS fixed — wildcard localhost:* allowed

## Phase 2: Auth ✅
- [x] POST /auth/register-org — atomic org + Fleet Manager account creation
- [x] POST /auth/login — multi-tenant login (email + password → JWT with orgId)
- [x] POST /auth/signup — join existing org by slug + invite code (bonus)
- [x] OrgSetupPage (2-step wizard)

## Phase 3: Backend Routers ✅

### Vehicles ✅
- [x] CRUD with tenantDb
- [x] Status: AVAILABLE, ON_TRIP, IN_SHOP, RETIRED
- [x] VehicleDocument CRUD + file upload (multer, disk storage)
- [x] Document expiry alert (30-day window)
- [x] MaintenanceSchedule CRUD (ODOMETER_INTERVAL, TIME_INTERVAL)
- [x] Audit log on all mutations

### Drivers ✅
- [x] CRUD with tenantDb
- [x] Safety Officer can only PATCH safetyScore (RBAC)
- [x] SafetyScoreHistory appended on score change
- [x] SUSPEND / UNSUSPEND actions
- [x] License expiry check on driver lookup

### Trips ✅
- [x] Create (DRAFT) with multi-stop support (TripStops)
- [x] Validate vehicle AVAILABLE + driver AVAILABLE + not expired
- [x] Cargo weight ≤ vehicle max capacity
- [x] Dispatch → sets vehicle/driver ON_TRIP
- [x] **Feature 6**: Duty-hour limit check on dispatch (check-on-read, daily reset)
- [x] Complete → sets vehicle AVAILABLE, increments odometer, increments duty hours
- [x] **Feature 7**: SLA/delay flag — actual duration vs plannedEtaHours × threshold
- [x] **Feature 4**: PoD (podPhotoUrl, podSigneeName) captured on complete
- [x] Cancel (DRAFT or DISPATCHED → frees vehicle + driver)
- [x] TripStop arrive endpoint
- [x] **Feature 3**: Auto-flag maintenance schedule on odometer/time trigger at trip completion
- [x] Audit log on all status transitions

### Maintenance ✅
- [x] Open maintenance log → vehicle → IN_SHOP (transaction)
- [x] Close maintenance log → vehicle → AVAILABLE (unless RETIRED), clears maintenanceDueFlag
- [x] Audit log

### Fuel & Expense ✅
- [x] FuelLog CRUD with tenantDb
- [x] **Feature 5**: Anomaly detection (>25% deviation from expected liters by vehicle type)
- [x] Receipt file upload for fuel logs
- [x] Expense CRUD with tenantDb
- [x] **Feature 8**: Expense approval workflow (PENDING_APPROVAL if amount > org threshold)
- [x] APPROVE / REJECT endpoints (Fleet Manager only)
- [x] Receipt file upload for expenses
- [x] Operational cost rollup endpoint

## Phase 4: Reports & Dashboards ✅
- [x] **Fleet Manager dashboard** — all KPIs + depot filter + alerts (expiring docs, pending expenses, fuel anomalies, maintenance due)
- [x] **Driver dashboard** — current trip, stop timeline, duty hours bar, safety score, weekly/monthly stats
- [x] **Finance dashboard** — total op cost, cost by category bars, top 5 expensive vehicles, inline approval
- [x] **Safety dashboard** — suspended drivers, expiring licenses, below-threshold drivers with score bars
- [x] Reports: fuel-efficiency, utilization, operational-cost, ROI
- [x] Role-specific reports: driver/trip-history, driver/fuel-efficiency, expense-breakdown, fuel-cost-trend, driver-compliance, safety-score-trend, incidents-suspensions
- [x] CSV export for all 4 report types
- [x] Audit log endpoint (Fleet Manager, paginated, filterable)

## Phase 5: Org Management ✅
- [x] GET /orgs/me — org profile + thresholds
- [x] PATCH /orgs/me — update thresholds
- [x] GET /orgs/me/depots — list depots with vehicle/driver counts
- [x] POST /orgs/me/depots — create depot
- [x] PATCH /orgs/me/depots/:id — update depot
- [x] DepotsPage (frontend)

## Phase 6: Frontend ✅
- [x] Auth context — org state, registerOrg, persists to localStorage with key `token`
- [x] OrgSetupPage — 2-step wizard (org details → admin account)
- [x] Login page links to /register
- [x] Role-based routing — auto-dispatch to correct dashboard by role
- [x] **Fleet Manager dashboard** — new alert KPIs (expiring docs, maintenance due, fuel anomalies, pending expenses), depot filter
- [x] **Driver dashboard** — full driver-specific view
- [x] **Finance dashboard** — cost breakdown, top vehicles, inline approval
- [x] **Safety dashboard** — license expiry list, below-threshold drivers
- [x] DepotsPage — depot cards with vehicle/driver counts
- [x] AuditLogPage — filterable, paginated, expandable before/after diff
- [x] Sidebar — Depots + Audit Log nav items, org name display
- [x] Full API client — all endpoints

## Phase 7: Testing ✅
- [x] vitest + supertest installed
- [x] `tests/setup.ts` — env loader
- [x] `tests/helpers.ts` — createTestUser (unique org+JWT), cleanupOrg (full cascade)
- [x] **tenant-isolation.test.ts** — 7 assertions:
  - Org B GET /vehicles/:orgAId → 404
  - Org B PATCH /vehicles/:orgAId → 404
  - Org B DELETE /vehicles/:orgAId → 404 (verifies DB record intact)
  - Org B GET /vehicles list → [] (no Org A data)
  - Org B GET /drivers/:orgAId → 404
  - Unauthenticated → 401
  - Org A can still access own vehicle → 200
- [x] **role-scope.test.ts**:
  - Driver A sees only own trips; Driver B doesn't see Driver A's trips
  - Finance cannot POST /vehicles → 403
  - Finance cannot POST /drivers → 403
  - Finance can GET /expenses → 200
  - Safety Officer can PATCH driver safetyScore → 200
  - Safety Officer cannot POST /vehicles → 403
  - Safety Officer cannot PATCH /trips/:id/dispatch → 403

## Phase 8: Seed ✅
- [x] 2 organizations (Kochi Logistics + Chennai Express)
- [x] 2 depots for Org 1 (Kochi Main, Kozhikode)
- [x] 4 roles seeded for Org 1 (fleet, driver, safety, finance)
- [x] 5 vehicles, 5 drivers, 2 trips (1 completed, 1 dispatched with stops), 2 maintenance logs, 2 fuel logs (1 anomalous), 2 expenses (1 pending), 2 vehicle docs (1 expiring), 1 maintenance schedule, 1 safety score history
- [x] Org 2 seeded with 1 vehicle for isolation testing

## Bonus Features ✅
- [x] Receipt file uploads (fuel logs + expenses) — disk adapter, swappable
- [x] Vehicle document file uploads
- [x] Audit log (write on all mutations, UI for Fleet Manager)
- [x] Dark mode (existing)
- [x] CSV export (4 report types)
- [x] Org registration wizard

## Running the App

```bash
# Prerequisites
docker run -d --name transitops-pg \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=transitops \
  -p 5432:5432 postgres:16

# Server
cd server && npm install
npx prisma db push
npm run seed
npm run dev        # :3001

# Client
cd client && npm install
npm run dev        # :5173 (or next available port)

# Tests
cd server && npm test
```

## Demo Credentials (Org 1 — Kochi Logistics)
| Role | Email | Password |
|------|-------|----------|
| Fleet Manager | fleet@transitops.com | password123 |
| Driver | driver@transitops.com | password123 |
| Safety Officer | safety@transitops.com | password123 |
| Finance Analyst | finance@transitops.com | password123 |

**Org 2 (isolation test):** fleet2@transitops.com / password123
