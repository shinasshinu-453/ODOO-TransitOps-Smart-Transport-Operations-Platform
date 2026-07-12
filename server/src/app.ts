import express from 'express';
import cors from 'cors';
import path from 'path';
import authRouter from './modules/auth/auth.router';
import vehiclesRouter from './modules/vehicles/vehicles.router';
import driversRouter from './modules/drivers/drivers.router';
import tripsRouter from './modules/trips/trips.router';
import maintenanceRouter from './modules/maintenance/maintenance.router';
import { fuelLogsRouter, expensesRouter, operationalCostRouter } from './modules/fuel-expense/fuel-expense.router';
import reportsRouter from './modules/reports/reports.router';
import orgsRouter from './modules/orgs/orgs.router';

const app = express();

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || /^http:\/\/localhost:\d+$/.test(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));

// Serve uploaded receipts/documents statically
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Routes
app.use('/auth', authRouter);
app.use('/orgs', orgsRouter);
app.use('/vehicles', vehiclesRouter);
app.use('/drivers', driversRouter);
app.use('/trips', tripsRouter);
app.use('/maintenance', maintenanceRouter);
app.use('/fuel-logs', fuelLogsRouter);
app.use('/expenses', expensesRouter);
app.use('/operational-cost', operationalCostRouter);
app.use('/dashboard', reportsRouter);
app.use('/reports', reportsRouter);
app.use('/audit-logs', reportsRouter);

export default app;
