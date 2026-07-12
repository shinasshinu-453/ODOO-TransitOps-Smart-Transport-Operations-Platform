import { useEffect, useState, useCallback } from 'react';
import { Plus, CheckCircle } from 'lucide-react';
import { maintenanceApi, vehiclesApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../store/authContext';
import { formatDate, formatCurrency } from '../lib/utils';

interface MaintenanceLog {
  id: string;
  description: string;
  cost: number;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
  vehicleId: string;
  vehicle: { id: string; name: string; registrationNumber: string };
}

interface VehicleOpt { id: string; name: string; registrationNumber: string; status: string; }

export function MaintenancePage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('FLEET_MANAGER');

  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [form, setForm] = useState({ vehicleId: '', description: '', cost: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      maintenanceApi.list(vehicleFilter ? { vehicleId: vehicleFilter } : undefined),
      vehiclesApi.list(),
    ]).then(([ml, vs]) => {
      setLogs(ml.data);
      setVehicles(vs.data);
    }).finally(() => setLoading(false));
  }, [vehicleFilter]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await maintenanceApi.create(form.vehicleId, { description: form.description, cost: form.cost });
      setCreateModal(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Create failed');
    } finally { setSaving(false); }
  };

  const handleClose = async (id: string) => {
    if (!confirm('Close this maintenance log? Vehicle will be set back to AVAILABLE.')) return;
    try { await maintenanceApi.close(id); load(); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      alert(msg || 'Close failed');
    }
  };

  const columns: Column<MaintenanceLog>[] = [
    { key: 'vehicle', header: 'Vehicle', render: l => <span>{l.vehicle?.name}<br/><span className="font-mono text-xs text-brand-400">{l.vehicle?.registrationNumber}</span></span> },
    { key: 'description', header: 'Description', render: l => <span className="max-w-xs truncate block" title={l.description}>{l.description}</span> },
    { key: 'cost', header: 'Cost', sortable: true, render: l => formatCurrency(l.cost) },
    { key: 'status', header: 'Status', render: l => <StatusBadge status={l.status} /> },
    { key: 'openedAt', header: 'Opened', sortable: true, render: l => formatDate(l.openedAt) },
    { key: 'closedAt', header: 'Closed', render: l => formatDate(l.closedAt) },
  ];

  // Summary stats
  const openCount = logs.filter(l => l.status === 'OPEN').length;
  const totalCost = logs.reduce((s, l) => s + l.cost, 0);
  const openCost = logs.filter(l => l.status === 'OPEN').reduce((s, l) => s + l.cost, 0);

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Maintenance</h1>
          <p className="text-slate-400 text-sm">{logs.length} logs • {openCount} open</p>
        </div>
        {canEdit && (
          <button id="add-maintenance-btn" onClick={() => { setForm({ vehicleId: '', description: '', cost: 0 }); setError(''); setCreateModal(true); }} className="btn-primary">
            <Plus className="w-4 h-4" /> Log Maintenance
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Open Issues', value: openCount, color: 'text-amber-400' },
          { label: 'Total Maintenance Cost', value: formatCurrency(totalCost), color: 'text-slate-100' },
          { label: 'Ongoing Cost (Open)', value: formatCurrency(openCost), color: 'text-red-400' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
            <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="card p-4 flex gap-3">
        <select className="select w-auto" value={vehicleFilter} onChange={e => setVehicleFilter(e.target.value)}>
          <option value="">All Vehicles</option>
          {vehicles.map(v => <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>)}
        </select>
      </div>

      <div className="card p-4">
        <DataTable
          data={logs as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          keyField="id"
          loading={loading}
          emptyMessage="No maintenance logs"
          actions={canEdit ? (row) => {
            const l = row as unknown as MaintenanceLog;
            return l.status === 'OPEN' ? (
              <button onClick={() => handleClose(l.id)} className="btn-success btn-sm">
                <CheckCircle className="w-3.5 h-3.5" /> Close
              </button>
            ) : null;
          } : undefined}
        />
      </div>

      {/* Create Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Log Maintenance">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 text-xs text-amber-400">
            ⚠ Creating a maintenance log will immediately set the vehicle status to IN_SHOP.
          </div>
          <div>
            <label className="label">Vehicle *</label>
            <select className="select" value={form.vehicleId} onChange={e => setForm(f => ({ ...f, vehicleId: e.target.value }))} required>
              <option value="">Select vehicle...</option>
              {vehicles.filter(v => v.status === 'AVAILABLE' || v.status === 'IN_SHOP').map(v => (
                <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber}) — {v.status}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description *</label>
            <textarea className="input" rows={3} value={form.description}
                      onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                      placeholder="Describe the maintenance work..." required />
          </div>
          <div>
            <label className="label">Cost (₹) *</label>
            <input className="input" type="number" min="0" value={form.cost}
                   onChange={e => setForm(f => ({ ...f, cost: parseFloat(e.target.value) }))} required />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Logging...</> : 'Log Maintenance'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setCreateModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
