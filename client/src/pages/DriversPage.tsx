import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { driversApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../store/authContext';
import { formatDate, isLicenseExpired, isLicenseExpiringSoon } from '../lib/utils';
import { cn } from '../lib/utils';

type DriverStatus = 'AVAILABLE' | 'ON_TRIP' | 'OFF_DUTY' | 'SUSPENDED';
const LICENSE_CATEGORIES = ['A', 'B', 'BE', 'C', 'CE', 'D'];
const STATUSES: DriverStatus[] = ['AVAILABLE', 'ON_TRIP', 'OFF_DUTY', 'SUSPENDED'];

interface Driver {
  id: string;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
  contactNumber: string;
  safetyScore: number;
  status: DriverStatus;
}

const emptyForm = { name: '', licenseNumber: '', licenseCategory: 'B', licenseExpiryDate: '', contactNumber: '', safetyScore: 100, status: 'AVAILABLE' as DriverStatus };

export function DriversPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('FLEET_MANAGER');
  const canEditScore = hasRole('SAFETY_OFFICER');

  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', q: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [scoreModal, setScoreModal] = useState<Driver | null>(null);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [newScore, setNewScore] = useState(100);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const p: Record<string, string> = {};
    if (filters.status) p.status = filters.status;
    if (filters.q) p.q = filters.q;
    setLoading(true);
    driversApi.list(p).then(r => setDrivers(r.data)).finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setModalOpen(true); };
  const openEdit = (d: Driver) => {
    setEditing(d);
    setForm({
      name: d.name, licenseNumber: d.licenseNumber, licenseCategory: d.licenseCategory,
      licenseExpiryDate: d.licenseExpiryDate.split('T')[0], contactNumber: d.contactNumber,
      safetyScore: d.safetyScore, status: d.status,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = { ...form, licenseExpiryDate: new Date(form.licenseExpiryDate).toISOString() };
      if (editing) await driversApi.update(editing.id, data as unknown as Record<string, unknown>);
      else await driversApi.create(data as unknown as Record<string, unknown>);
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleScoreSave = async () => {
    if (!scoreModal) return;
    setSaving(true);
    try {
      await driversApi.update(scoreModal.id, { safetyScore: newScore });
      setScoreModal(null);
      load();
    } catch { alert('Update failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try { await driversApi.delete(deleteId); setDeleteId(null); load(); }
    catch { alert('Delete failed'); }
  };

  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const val = e.target.type === 'number' ? parseFloat(e.target.value) : e.target.value;
    setForm(f => ({ ...f, [k]: val }));
  };

  const columns: Column<Driver>[] = [
    { key: 'name', header: 'Name', sortable: true },
    { key: 'licenseNumber', header: 'License No.', render: d => <span className="font-mono text-brand-400">{d.licenseNumber}</span> },
    { key: 'licenseCategory', header: 'Category' },
    {
      key: 'licenseExpiryDate', header: 'License Expiry', sortable: true,
      render: d => {
        const expired = isLicenseExpired(d.licenseExpiryDate);
        const soon = isLicenseExpiringSoon(d.licenseExpiryDate);
        return (
          <div className={cn('flex items-center gap-1.5',
            expired ? 'text-red-400' : soon ? 'text-amber-400' : 'text-slate-200')}>
            {(expired || soon) && <AlertTriangle className="w-3.5 h-3.5" />}
            {formatDate(d.licenseExpiryDate)}
            {expired && <span className="text-xs">(EXPIRED)</span>}
            {!expired && soon && <span className="text-xs">(soon)</span>}
          </div>
        );
      }
    },
    { key: 'status', header: 'Status', render: d => <StatusBadge status={d.status} /> },
    {
      key: 'safetyScore', header: 'Safety Score', sortable: true,
      render: d => (
        <div className="flex items-center gap-2">
          <div className="w-16 h-1.5 bg-surface-3 rounded-full overflow-hidden">
            <div className={cn('h-full rounded-full', d.safetyScore >= 80 ? 'bg-emerald-500' : d.safetyScore >= 60 ? 'bg-amber-500' : 'bg-red-500')}
                 style={{ width: `${d.safetyScore}%` }} />
          </div>
          <span className="font-semibold">{d.safetyScore}</span>
        </div>
      )
    },
    { key: 'contactNumber', header: 'Contact' },
  ];

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Driver Management</h1>
          <p className="text-slate-400 text-sm">{drivers.length} drivers total</p>
        </div>
        {canEdit && (
          <button id="add-driver-btn" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Driver
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <select className="select w-auto" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Expiry warnings */}
      {drivers.some(d => isLicenseExpired(d.licenseExpiryDate) || isLicenseExpiringSoon(d.licenseExpiryDate)) && (
        <div className="card p-4 border-amber-500/20 bg-amber-500/5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-400">License Expiry Alerts</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {drivers.filter(d => isLicenseExpired(d.licenseExpiryDate)).length} driver(s) with expired licenses,{' '}
              {drivers.filter(d => isLicenseExpiringSoon(d.licenseExpiryDate)).length} expiring within 30 days.
            </p>
          </div>
        </div>
      )}

      <div className="card p-4">
        <DataTable
          data={drivers as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          keyField="id"
          loading={loading}
          onSearch={q => setFilters(f => ({ ...f, q }))}
          searchPlaceholder="Search by name or license..."
          actions={(row) => {
            const d = row as unknown as Driver;
            return (
              <>
                {canEditScore && !canEdit && (
                  <button onClick={() => { setScoreModal(d); setNewScore(d.safetyScore); }}
                          className="btn-ghost btn-icon btn-sm text-slate-400 hover:text-amber-400" title="Edit Safety Score">
                    <ShieldAlert className="w-4 h-4" />
                  </button>
                )}
                {canEdit && (
                  <>
                    <button onClick={() => openEdit(d)} className="btn-ghost btn-icon btn-sm text-slate-400 hover:text-brand-400">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteId(d.id)} className="btn-ghost btn-icon btn-sm text-slate-400 hover:text-red-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </>
            );
          }}
        />
      </div>

      {/* Create/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Driver' : 'Add Driver'}>
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Full Name *</label>
              <input className="input" value={form.name} onChange={setF('name')} required />
            </div>
            <div>
              <label className="label">License Number *</label>
              <input className="input font-mono" value={form.licenseNumber} onChange={setF('licenseNumber')} required />
            </div>
            <div>
              <label className="label">License Category *</label>
              <select className="select" value={form.licenseCategory} onChange={setF('licenseCategory')}>
                {LICENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">License Expiry *</label>
              <input className="input" type="date" value={form.licenseExpiryDate} onChange={setF('licenseExpiryDate')} required />
            </div>
            <div>
              <label className="label">Contact Number *</label>
              <input className="input" value={form.contactNumber} onChange={setF('contactNumber')} required />
            </div>
            <div>
              <label className="label">Safety Score (0–100)</label>
              <input className="input" type="number" min="0" max="100" value={form.safetyScore} onChange={setF('safetyScore')} />
            </div>
            {editing && (
              <div>
                <label className="label">Status</label>
                <select className="select" value={form.status} onChange={setF('status')}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Saving...</> : (editing ? 'Update Driver' : 'Add Driver')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
          </div>
        </form>
      </Modal>

      {/* Safety Score Modal (Safety Officer) */}
      <Modal open={!!scoreModal} onClose={() => setScoreModal(null)} title="Edit Safety Score">
        <div className="space-y-4">
          <p className="text-slate-300">Driver: <strong>{scoreModal?.name}</strong></p>
          <div>
            <label className="label">Safety Score (0–100)</label>
            <input className="input" type="number" min="0" max="100" value={newScore} onChange={e => setNewScore(parseFloat(e.target.value))} />
          </div>
          <div className="flex gap-3">
            <button onClick={handleScoreSave} className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Saving...</> : 'Update Score'}
            </button>
            <button onClick={() => setScoreModal(null)} className="btn-secondary flex-1">Cancel</button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Driver">
        <p className="text-slate-300 mb-6">Are you sure? This cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={handleDelete} className="btn-danger flex-1">Delete</button>
          <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1">Cancel</button>
        </div>
      </Modal>
    </div>
  );
}
