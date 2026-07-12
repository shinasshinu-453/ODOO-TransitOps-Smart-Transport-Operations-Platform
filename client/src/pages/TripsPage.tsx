import { useEffect, useState, useCallback } from 'react';
import { Plus, Send, CheckCircle, XCircle, Filter } from 'lucide-react';
import { tripsApi, vehiclesApi, driversApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../store/authContext';
import { formatDate } from '../lib/utils';

type TripStatus = 'DRAFT' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED';

interface Trip {
  id: string;
  source: string;
  destination: string;
  status: TripStatus;
  cargoWeightKg: number;
  plannedDistanceKm: number;
  actualDistanceKm: number | null;
  fuelConsumedLiters: number | null;
  revenueAmount: number;
  dispatchedAt: string | null;
  completedAt: string | null;
  vehicle: { id: string; name: string; registrationNumber: string };
  driver: { id: string; name: string; licenseNumber: string };
  createdAt: string;
}

interface VehicleOpt { id: string; name: string; registrationNumber: string; maxLoadCapacityKg: number; status: string; }
interface DriverOpt { id: string; name: string; status: string; licenseExpiryDate: string; }

const emptyForm = { source: '', destination: '', vehicleId: '', driverId: '', cargoWeightKg: 0, plannedDistanceKm: 0, revenueAmount: 0 };
const STATUSES: TripStatus[] = ['DRAFT', 'DISPATCHED', 'COMPLETED', 'CANCELLED'];

export function TripsPage() {
  const { hasRole } = useAuth();
  const canCreate = hasRole('FLEET_MANAGER', 'DRIVER');

  const [trips, setTrips] = useState<Trip[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOpt[]>([]);
  const [drivers, setDrivers] = useState<DriverOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [completeModal, setCompleteModal] = useState<Trip | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [completeForm, setCompleteForm] = useState({ actualDistanceKm: 0, fuelConsumedLiters: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const p: Record<string, string> = {};
    if (statusFilter) p.status = statusFilter;
    setLoading(true);
    Promise.all([
      tripsApi.list(p),
      vehiclesApi.list({ status: 'AVAILABLE' }),
      driversApi.list({ status: 'AVAILABLE' }),
    ]).then(([tr, vs, ds]) => {
      setTrips(tr.data);
      setVehicles(vs.data);
      setDrivers(ds.data);
    }).finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm(emptyForm); setError(''); setCreateModal(true); };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await tripsApi.create(form as unknown as Record<string, unknown>);
      setCreateModal(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Create failed');
    } finally { setSaving(false); }
  };

  const handleDispatch = async (id: string) => {
    if (!confirm('Dispatch this trip? Vehicle and driver will be set to ON_TRIP.')) return;
    try { await tripsApi.dispatch(id); load(); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      alert(msg || 'Dispatch failed');
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModal) return;
    setSaving(true);
    try {
      await tripsApi.complete(completeModal.id, completeForm);
      setCompleteModal(null);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      alert(msg || 'Complete failed');
    } finally { setSaving(false); }
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this trip?')) return;
    try { await tripsApi.cancel(id); load(); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      alert(msg || 'Cancel failed');
    }
  };

  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const val = e.target.type === 'number' ? parseFloat(e.target.value) : e.target.value;
    setForm(f => ({ ...f, [k]: val }));
  };

  // Get selected vehicle capacity for validation hint
  const selectedVehicle = vehicles.find(v => v.id === form.vehicleId);

  const columns: Column<Trip>[] = [
    { key: 'source', header: 'Route', render: t => <span>{t.source} <span className="text-slate-500">→</span> {t.destination}</span> },
    { key: 'vehicle', header: 'Vehicle', render: t => t.vehicle ? <span className="text-sm">{t.vehicle.name}<br/><span className="font-mono text-xs text-brand-400">{t.vehicle.registrationNumber}</span></span> : '—' },
    { key: 'driver', header: 'Driver', render: t => t.driver?.name || '—' },
    { key: 'cargoWeightKg', header: 'Cargo', render: t => `${t.cargoWeightKg.toLocaleString()} kg` },
    { key: 'status', header: 'Status', render: t => <StatusBadge status={t.status} /> },
    { key: 'dispatchedAt', header: 'Dispatched', render: t => formatDate(t.dispatchedAt) },
    { key: 'completedAt', header: 'Completed', render: t => formatDate(t.completedAt) },
    { key: 'revenueAmount', header: 'Revenue', render: t => t.revenueAmount > 0 ? `₹${t.revenueAmount.toLocaleString()}` : '—' },
  ];

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Trip Management</h1>
          <p className="text-slate-400 text-sm">{trips.length} trips</p>
        </div>
        {canCreate && (
          <button id="create-trip-btn" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> New Trip
          </button>
        )}
      </div>

      <div className="card p-4 flex gap-3 flex-wrap">
        <Filter className="w-4 h-4 text-slate-500 self-center" />
        <select className="select w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card p-4">
        <DataTable
          data={trips as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          keyField="id"
          loading={loading}
          emptyMessage="No trips found"
          actions={(row) => {
            const t = row as unknown as Trip;
            return (
              <div className="flex gap-1">
                {t.status === 'DRAFT' && canCreate && (
                  <button onClick={() => handleDispatch(t.id)} className="btn-success btn-sm" title="Dispatch">
                    <Send className="w-3.5 h-3.5" /> Dispatch
                  </button>
                )}
                {t.status === 'DISPATCHED' && canCreate && (
                  <>
                    <button onClick={() => { setCompleteModal(t); setCompleteForm({ actualDistanceKm: t.plannedDistanceKm, fuelConsumedLiters: 0 }); }}
                            className="btn-success btn-sm" title="Complete">
                      <CheckCircle className="w-3.5 h-3.5" /> Complete
                    </button>
                    <button onClick={() => handleCancel(t.id)} className="btn-danger btn-sm" title="Cancel">
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                {t.status === 'DRAFT' && canCreate && (
                  <button onClick={() => handleCancel(t.id)} className="btn-danger btn-sm" title="Cancel">
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          }}
        />
      </div>

      {/* Create Trip Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create New Trip">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">From (Source) *</label>
              <input className="input" value={form.source} onChange={setF('source')} placeholder="Mumbai" required />
            </div>
            <div>
              <label className="label">To (Destination) *</label>
              <input className="input" value={form.destination} onChange={setF('destination')} placeholder="Pune" required />
            </div>
            <div className="col-span-2">
              <label className="label">Vehicle * (Available only)</label>
              <select className="select" value={form.vehicleId} onChange={setF('vehicleId')} required>
                <option value="">Select vehicle...</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber}) — max {v.maxLoadCapacityKg}kg</option>
                ))}
              </select>
              {selectedVehicle && (
                <p className="text-xs text-slate-500 mt-1">Max load: {selectedVehicle.maxLoadCapacityKg.toLocaleString()} kg</p>
              )}
            </div>
            <div className="col-span-2">
              <label className="label">Driver * (Available only)</label>
              <select className="select" value={form.driverId} onChange={setF('driverId')} required>
                <option value="">Select driver...</option>
                {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Cargo Weight (kg) *</label>
              <input className="input" type="number" min="0" step="100"
                     value={form.cargoWeightKg} onChange={setF('cargoWeightKg')} required />
              {selectedVehicle && form.cargoWeightKg > selectedVehicle.maxLoadCapacityKg && (
                <p className="text-xs text-red-400 mt-1">⚠ Exceeds vehicle capacity ({selectedVehicle.maxLoadCapacityKg} kg)</p>
              )}
            </div>
            <div>
              <label className="label">Planned Distance (km) *</label>
              <input className="input" type="number" min="0" value={form.plannedDistanceKm} onChange={setF('plannedDistanceKm')} required />
            </div>
            <div>
              <label className="label">Expected Revenue (₹)</label>
              <input className="input" type="number" min="0" value={form.revenueAmount} onChange={setF('revenueAmount')} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Creating...</> : 'Create Trip'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setCreateModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>

      {/* Complete Trip Modal */}
      <Modal open={!!completeModal} onClose={() => setCompleteModal(null)} title="Complete Trip">
        <form onSubmit={handleComplete} className="space-y-4">
          <p className="text-slate-400 text-sm">
            {completeModal?.source} → {completeModal?.destination}
          </p>
          <div>
            <label className="label">Actual Distance (km) *</label>
            <input className="input" type="number" min="0" step="0.1"
                   value={completeForm.actualDistanceKm}
                   onChange={e => setCompleteForm(f => ({ ...f, actualDistanceKm: parseFloat(e.target.value) }))}
                   required />
          </div>
          <div>
            <label className="label">Fuel Consumed (liters) *</label>
            <input className="input" type="number" min="0" step="0.1"
                   value={completeForm.fuelConsumedLiters}
                   onChange={e => setCompleteForm(f => ({ ...f, fuelConsumedLiters: parseFloat(e.target.value) }))}
                   required />
          </div>
          {completeForm.fuelConsumedLiters > 0 && (
            <div className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-400">
              Fuel efficiency: {(completeForm.actualDistanceKm / completeForm.fuelConsumedLiters).toFixed(2)} km/L
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-success flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Completing...</> : 'Mark Complete'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setCompleteModal(null)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
