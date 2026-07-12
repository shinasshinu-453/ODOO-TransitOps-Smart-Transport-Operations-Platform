import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001',
});

API.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

API.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  registerOrg: (data: Record<string, unknown>) => API.post('/auth/register-org', data),
  login: (email: string, password: string) => API.post('/auth/login', { email, password }),
  signup: (data: Record<string, unknown>) => API.post('/auth/signup', data),
};

// ─── Orgs ─────────────────────────────────────────────────────────────────────
export const orgsApi = {
  me: () => API.get('/orgs/me'),
  update: (data: Record<string, unknown>) => API.patch('/orgs/me', data),
  depots: () => API.get('/orgs/me/depots'),
  createDepot: (data: Record<string, unknown>) => API.post('/orgs/me/depots', data),
  updateDepot: (id: string, data: Record<string, unknown>) => API.patch(`/orgs/me/depots/${id}`, data),
  dashboard: (depotId?: string) => API.get('/orgs/me/dashboard', { params: depotId ? { depotId } : {} }),
  users: () => API.get('/orgs/me/users'),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardApi = {
  kpis: (depotId?: string) => API.get('/dashboard/kpis', { params: depotId ? { depotId } : {} }),
  driver: () => API.get('/dashboard/driver'),
  finance: () => API.get('/dashboard/finance'),
  safety: () => API.get('/dashboard/safety'),
};

// ─── Vehicles ─────────────────────────────────────────────────────────────────
export const vehiclesApi = {
  list: (params?: Record<string, string>) => API.get('/vehicles', { params }),
  get: (id: string) => API.get(`/vehicles/${id}`),
  create: (data: Record<string, unknown>) => API.post('/vehicles', data),
  update: (id: string, data: Record<string, unknown>) => API.patch(`/vehicles/${id}`, data),
  delete: (id: string) => API.delete(`/vehicles/${id}`),
  // Documents
  listDocuments: (vehicleId: string) => API.get(`/vehicles/${vehicleId}/documents`),
  createDocument: (vehicleId: string, data: Record<string, unknown>) => API.post(`/vehicles/${vehicleId}/documents`, data),
  uploadDocument: (vehicleId: string, docId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return API.post(`/vehicles/${vehicleId}/documents/${docId}/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  // Maintenance Schedules
  listSchedules: (vehicleId: string) => API.get(`/vehicles/${vehicleId}/maintenance-schedule`),
  createSchedule: (vehicleId: string, data: Record<string, unknown>) => API.post(`/vehicles/${vehicleId}/maintenance-schedule`, data),
  updateSchedule: (vehicleId: string, schedId: string, data: Record<string, unknown>) => API.patch(`/vehicles/${vehicleId}/maintenance-schedule/${schedId}`, data),
};

// ─── Drivers ──────────────────────────────────────────────────────────────────
export const driversApi = {
  list: (params?: Record<string, string>) => API.get('/drivers', { params }),
  get: (id: string) => API.get(`/drivers/${id}`),
  create: (data: Record<string, unknown>) => API.post('/drivers', data),
  update: (id: string, data: Record<string, unknown>) => API.patch(`/drivers/${id}`, data),
  delete: (id: string) => API.delete(`/drivers/${id}`),
};

// ─── Trips ────────────────────────────────────────────────────────────────────
export const tripsApi = {
  list: (params?: Record<string, string>) => API.get('/trips', { params }),
  get: (id: string) => API.get(`/trips/${id}`),
  create: (data: Record<string, unknown>) => API.post('/trips', data),
  dispatch: (id: string) => API.patch(`/trips/${id}/dispatch`),
  complete: (id: string, data: Record<string, unknown>) => API.patch(`/trips/${id}/complete`, data),
  cancel: (id: string) => API.patch(`/trips/${id}/cancel`),
  arriveStop: (tripId: string, stopId: string) => API.patch(`/trips/${tripId}/stops/${stopId}/arrive`),
};

// ─── Maintenance ──────────────────────────────────────────────────────────────
export const maintenanceApi = {
  list: (params?: Record<string, string>) => API.get('/maintenance', { params }),
  get: (id: string) => API.get(`/maintenance/${id}`),
  create: (vehicleId: string, data: Record<string, unknown>) => API.post(`/maintenance/vehicles/${vehicleId}/open`, data),
  close: (id: string) => API.patch(`/maintenance/${id}/close`),
};

// ─── Fuel & Expense ───────────────────────────────────────────────────────────
export const fuelExpenseApi = {
  listFuelLogs: (params?: Record<string, string>) => API.get('/fuel-logs', { params }),
  createFuelLog: (data: Record<string, unknown>) => API.post('/fuel-logs', data),
  uploadFuelReceipt: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return API.post(`/fuel-logs/${id}/receipt`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  listExpenses: (params?: Record<string, string>) => API.get('/expenses', { params }),
  createExpense: (data: Record<string, unknown>) => API.post('/expenses', data),
  approveExpense: (id: string) => API.patch(`/expenses/${id}/approve`),
  rejectExpense: (id: string) => API.patch(`/expenses/${id}/reject`),
  uploadExpenseReceipt: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return API.post(`/expenses/${id}/receipt`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  operationalCost: () => API.get('/operational-cost'),
};

// ─── Reports ──────────────────────────────────────────────────────────────────
export const reportsApi = {
  fuelEfficiency: () => API.get('/reports/fuel-efficiency'),
  utilization: () => API.get('/reports/utilization'),
  operationalCost: () => API.get('/reports/operational-cost'),
  roi: () => API.get('/reports/roi'),
  expenseBreakdown: () => API.get('/reports/expense-breakdown'),
  fuelCostTrend: () => API.get('/reports/fuel-cost-trend'),
  driverTripHistory: () => API.get('/reports/driver/trip-history'),
  driverFuelEfficiency: () => API.get('/reports/driver/fuel-efficiency'),
  driverCompliance: () => API.get('/reports/driver-compliance'),
  safetyScoreTrend: (driverId?: string) => API.get('/reports/safety-score-trend', { params: driverId ? { driverId } : {} }),
  incidentsSuspensions: () => API.get('/reports/incidents-suspensions'),
  export: (report: string) => API.get('/reports/export', { params: { report }, responseType: 'blob' }),
};

// ─── Audit ────────────────────────────────────────────────────────────────────
export const auditApi = {
  list: (params?: Record<string, string>) => API.get('/audit-logs', { params }),
};

export default API;
