import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Filter } from 'lucide-react';
import { vehiclesApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../store/authContext';
import { formatCurrency } from '../lib/utils';

type VehicleStatus = 'AVAILABLE' | 'ON_TRIP' | 'IN_SHOP' | 'RETIRED';

interface Vehicle {
  id: string;
  registrationNumber: string;
  name: string;
  type: string;
  maxLoadCapacityKg: number;
  odometerKm: number;
  acquisitionCost: number;
  status: VehicleStatus;
  region: string;
  createdAt: string;
}

const TYPES = ['Truck', 'Van', 'Sedan', 'Motorcycle', 'Bus', 'Other'];
const REGIONS = ['North', 'South', 'East', 'West', 'Central'];
const STATUSES: VehicleStatus[] = ['AVAILABLE', 'ON_TRIP', 'IN_SHOP', 'RETIRED'];

const emptyForm = { registrationNumber: '', name: '', type: 'Truck', maxLoadCapacityKg: 0, odometerKm: 0, acquisitionCost: 0, status: 'AVAILABLE' as VehicleStatus, region: 'North' };

export function VehiclesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('FLEET_MANAGER');

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', type: '', region: '', q: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const p: Record<string, string> = {};
    if (filters.status) p.status = filters.status;
    if (filters.type) p.type = filters.type;
    if (filters.region) p.region = filters.region;
    if (filters.q) p.q = filters.q;
    setLoading(true);
    vehiclesApi.list(p).then(r => setVehicles(r.data)).finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setModalOpen(true); };
  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({ registrationNumber: v.registrationNumber, name: v.name, type: v.type, maxLoadCapacityKg: v.maxLoadCapacityKg, odometerKm: v.odometerKm, acquisitionCost: v.acquisitionCost, status: v.status, region: v.region });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await vehiclesApi.update(editing.id, form as unknown as Record<string, unknown>);
      } else {
        await vehiclesApi.create(form as unknown as Record<string, unknown>);
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await vehiclesApi.delete(deleteId);
      setDeleteId(null);
      load();
    } catch {
      alert('Delete failed — vehicle may have related trips or logs.');
    }
  };

  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const val = e.target.type === 'number' ? parseFloat(e.target.value) : e.target.value;
    setForm(f => ({ ...f, [k]: val }));
  };

  const columns: Column<Vehicle>[] = [
    { key: 'registrationNumber', header: 'Reg. No.', sortable: true, render: v => <span className="font-mono font-semibold text-brand-400">{v.registrationNumber}</span> },
    { key: 'name', header: 'Name', sortable: true },
    { key: 'type', header: 'Type', sortable: true },
    { key: 'status', header: 'Status', render: v => <StatusBadge status={v.status} /> },
    { key: 'region', header: 'Region', sortable: true },
    { key: 'maxLoadCapacityKg', header: 'Capacity', sortable: true, render: v => `${v.maxLoadCapacityKg.toLocaleString()} kg` },
    { key: 'odometerKm', header: 'Odometer', sortable: true, render: v => `${v.odometerKm.toLocaleString()} km` },
    { key: 'acquisitionCost', header: 'Acq. Cost', sortable: true, render: v => formatCurrency(v.acquisitionCost) },
  ];

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Vehicle Registry</h1>
          <p className="text-slate-400 text-sm">{vehicles.length} vehicles total</p>
        </div>
        {canEdit && (
          <button id="add-vehicle-btn" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Vehicle
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <Filter className="w-4 h-4 text-slate-500 self-center" />
        <select className="select w-auto" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="select w-auto" value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
          <option value="">All Types</option>
          {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select w-auto" value={filters.region} onChange={e => setFilters(f => ({ ...f, region: e.target.value }))}>
          <option value="">All Regions</option>
          {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      <div className="card p-4">
        <DataTable
          data={vehicles as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          keyField="id"
          loading={loading}
          onSearch={q => setFilters(f => ({ ...f, q }))}
          searchPlaceholder="Search by name or reg. number..."
          actions={canEdit ? (row) => (
            <>
              <button onClick={() => openEdit(row as unknown as Vehicle)} className="btn-ghost btn-icon btn-sm text-slate-400 hover:text-brand-400">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => setDeleteId((row as unknown as Vehicle).id)} className="btn-ghost btn-icon btn-sm text-slate-400 hover:text-red-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          ) : undefined}
        />
      </div>

      {/* Create/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Vehicle' : 'Add Vehicle'}>
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Registration Number *</label>
              <input className="input" value={form.registrationNumber} onChange={setF('registrationNumber')} placeholder="TR-001-XX" required />
            </div>
            <div>
              <label className="label">Vehicle Name *</label>
              <input className="input" value={form.name} onChange={setF('name')} placeholder="Atlas Heavy" required />
            </div>
            <div>
              <label className="label">Type *</label>
              <select className="select" value={form.type} onChange={setF('type')}>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Max Load (kg) *</label>
              <input className="input" type="number" min="0" step="100" value={form.maxLoadCapacityKg} onChange={setF('maxLoadCapacityKg')} required />
            </div>
            <div>
              <label className="label">Odometer (km)</label>
              <input className="input" type="number" min="0" value={form.odometerKm} onChange={setF('odometerKm')} />
            </div>
            <div>
              <label className="label">Acquisition Cost (₹) *</label>
              <input className="input" type="number" min="0" value={form.acquisitionCost} onChange={setF('acquisitionCost')} required />
            </div>
            <div>
              <label className="label">Region *</label>
              <select className="select" value={form.region} onChange={setF('region')}>
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            {editing && (
              <div className="col-span-2">
                <label className="label">Status</label>
                <select className="select" value={form.status} onChange={setF('status')}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Saving...</> : (editing ? 'Update Vehicle' : 'Add Vehicle')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Vehicle">
        <p className="text-slate-300 mb-6">Are you sure you want to delete this vehicle? This action cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={handleDelete} className="btn-danger flex-1">Delete</button>
          <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1">Cancel</button>
        </div>
      </Modal>
    </div>
  );
}
