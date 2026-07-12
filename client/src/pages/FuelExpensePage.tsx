import { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { fuelExpenseApi, vehiclesApi, tripsApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { useAuth } from '../store/authContext';
import { formatDate, formatCurrency } from '../lib/utils';

interface FuelLog {
  id: string;
  vehicleId: string;
  tripId: string | null;
  liters: number;
  cost: number;
  date: string;
  vehicle: { name: string; registrationNumber: string };
}

interface Expense {
  id: string;
  vehicleId: string;
  type: string;
  amount: number;
  description: string;
  date: string;
  vehicle: { name: string; registrationNumber: string };
}

interface OpCost {
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  fuelCost: number;
  maintenanceCost: number;
  totalOperationalCost: number;
}

interface VehicleOpt { id: string; name: string; registrationNumber: string; }
interface TripOpt { id: string; source: string; destination: string; status: string; }

const EXPENSE_TYPES = ['FUEL', 'TOLL', 'MAINTENANCE', 'OTHER'];

export function FuelExpensePage() {
  const { hasRole } = useAuth();
  const canLog = hasRole('FLEET_MANAGER', 'DRIVER', 'FINANCIAL_ANALYST');

  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [opCosts, setOpCosts] = useState<OpCost[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOpt[]>([]);
  const [trips, setTrips] = useState<TripOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'fuel' | 'expenses' | 'costs'>('fuel');
  const [fuelModal, setFuelModal] = useState(false);
  const [expenseModal, setExpenseModal] = useState(false);
  const [fuelForm, setFuelForm] = useState({ vehicleId: '', tripId: '', liters: 0, cost: 0, date: '' });
  const [expenseForm, setExpenseForm] = useState({ vehicleId: '', type: 'TOLL', amount: 0, description: '', date: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fuelExpenseApi.listFuelLogs(),
      fuelExpenseApi.listExpenses(),
      fuelExpenseApi.operationalCost(),
      vehiclesApi.list(),
      tripsApi.list(),
    ]).then(([fl, ex, oc, vs, tr]) => {
      setFuelLogs(fl.data);
      setExpenses(ex.data);
      setOpCosts(oc.data);
      setVehicles(vs.data);
      setTrips(tr.data);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleFuelSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data: Record<string, unknown> = { vehicleId: fuelForm.vehicleId, liters: fuelForm.liters, cost: fuelForm.cost };
      if (fuelForm.tripId) data.tripId = fuelForm.tripId;
      if (fuelForm.date) data.date = new Date(fuelForm.date).toISOString();
      await fuelExpenseApi.createFuelLog(data);
      setFuelModal(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Save failed');
    } finally { setSaving(false); }
  };

  const handleExpenseSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data: Record<string, unknown> = { vehicleId: expenseForm.vehicleId, type: expenseForm.type, amount: expenseForm.amount, description: expenseForm.description };
      if (expenseForm.date) data.date = new Date(expenseForm.date).toISOString();
      await fuelExpenseApi.createExpense(data);
      setExpenseModal(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Save failed');
    } finally { setSaving(false); }
  };

  const fuelCols: Column<FuelLog>[] = [
    { key: 'vehicle', header: 'Vehicle', render: f => <span>{f.vehicle?.name}<br/><span className="font-mono text-xs text-brand-400">{f.vehicle?.registrationNumber}</span></span> },
    { key: 'liters', header: 'Liters', sortable: true, render: f => `${f.liters.toFixed(1)} L` },
    { key: 'cost', header: 'Cost', sortable: true, render: f => formatCurrency(f.cost) },
    { key: 'date', header: 'Date', sortable: true, render: f => formatDate(f.date) },
    { key: 'tripId', header: 'Trip', render: f => f.tripId ? <span className="font-mono text-xs text-slate-400">{f.tripId.slice(0, 8)}...</span> : '—' },
  ];

  const expenseCols: Column<Expense>[] = [
    { key: 'vehicle', header: 'Vehicle', render: e => <span>{e.vehicle?.name}<br/><span className="font-mono text-xs text-brand-400">{e.vehicle?.registrationNumber}</span></span> },
    { key: 'type', header: 'Type', render: e => <span className="badge bg-surface-3 text-slate-300">{e.type}</span> },
    { key: 'amount', header: 'Amount', sortable: true, render: e => formatCurrency(e.amount) },
    { key: 'description', header: 'Description' },
    { key: 'date', header: 'Date', sortable: true, render: e => formatDate(e.date) },
  ];

  const opCostCols: Column<OpCost>[] = [
    { key: 'vehicleName', header: 'Vehicle', render: o => <span>{o.vehicleName}<br/><span className="font-mono text-xs text-brand-400">{o.registrationNumber}</span></span> },
    { key: 'fuelCost', header: 'Fuel Cost', sortable: true, render: o => formatCurrency(o.fuelCost) },
    { key: 'maintenanceCost', header: 'Maintenance', sortable: true, render: o => formatCurrency(o.maintenanceCost) },
    {
      key: 'totalOperationalCost', header: 'Total Cost', sortable: true,
      render: o => <span className="font-bold text-slate-100">{formatCurrency(o.totalOperationalCost)}</span>
    },
  ];

  const tabs = [
    { key: 'fuel', label: 'Fuel Logs', count: fuelLogs.length },
    { key: 'expenses', label: 'Expenses', count: expenses.length },
    { key: 'costs', label: 'Operational Cost', count: opCosts.length },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Fuel & Expenses</h1>
          <p className="text-slate-400 text-sm">Track operational costs</p>
        </div>
        {canLog && (
          <div className="flex gap-2">
            <button onClick={() => { setFuelForm({ vehicleId: '', tripId: '', liters: 0, cost: 0, date: '' }); setError(''); setFuelModal(true); }} className="btn-primary">
              <Plus className="w-4 h-4" /> Fuel Log
            </button>
            <button onClick={() => { setExpenseForm({ vehicleId: '', type: 'TOLL', amount: 0, description: '', date: '' }); setError(''); setExpenseModal(true); }} className="btn-secondary">
              <Plus className="w-4 h-4" /> Expense
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 p-1 rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            {tab.label}
            <span className="ml-1.5 text-xs opacity-70">({tab.count})</span>
          </button>
        ))}
      </div>

      <div className="card p-4">
        {activeTab === 'fuel' && (
          <DataTable data={fuelLogs as unknown as Record<string, unknown>[]} columns={fuelCols as unknown as Column<Record<string, unknown>>[]} keyField="id" loading={loading} emptyMessage="No fuel logs" />
        )}
        {activeTab === 'expenses' && (
          <DataTable data={expenses as unknown as Record<string, unknown>[]} columns={expenseCols as unknown as Column<Record<string, unknown>>[]} keyField="id" loading={loading} emptyMessage="No expenses" />
        )}
        {activeTab === 'costs' && (
          <DataTable data={opCosts as unknown as Record<string, unknown>[]} columns={opCostCols as unknown as Column<Record<string, unknown>>[]} keyField="vehicleId" loading={loading} emptyMessage="No data" />
        )}
      </div>

      {/* Fuel Log Modal */}
      <Modal open={fuelModal} onClose={() => setFuelModal(false)} title="Log Fuel">
        <form onSubmit={handleFuelSave} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div>
            <label className="label">Vehicle *</label>
            <select className="select" value={fuelForm.vehicleId} onChange={e => setFuelForm(f => ({ ...f, vehicleId: e.target.value }))} required>
              <option value="">Select vehicle...</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>)}
            </select>
          </div>
          <div>
            <label className="label">Trip (optional)</label>
            <select className="select" value={fuelForm.tripId} onChange={e => setFuelForm(f => ({ ...f, tripId: e.target.value }))}>
              <option value="">No trip</option>
              {trips.filter(t => t.status !== 'CANCELLED').map(t => (
                <option key={t.id} value={t.id}>{t.source} → {t.destination} ({t.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Liters *</label>
              <input className="input" type="number" min="0" step="0.1" value={fuelForm.liters} onChange={e => setFuelForm(f => ({ ...f, liters: parseFloat(e.target.value) }))} required />
            </div>
            <div>
              <label className="label">Cost (₹) *</label>
              <input className="input" type="number" min="0" value={fuelForm.cost} onChange={e => setFuelForm(f => ({ ...f, cost: parseFloat(e.target.value) }))} required />
            </div>
            <div>
              <label className="label">Date</label>
              <input className="input" type="date" value={fuelForm.date} onChange={e => setFuelForm(f => ({ ...f, date: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Saving...</> : 'Log Fuel'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setFuelModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal open={expenseModal} onClose={() => setExpenseModal(false)} title="Log Expense">
        <form onSubmit={handleExpenseSave} className="space-y-4">
          {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}
          <div>
            <label className="label">Vehicle *</label>
            <select className="select" value={expenseForm.vehicleId} onChange={e => setExpenseForm(f => ({ ...f, vehicleId: e.target.value }))} required>
              <option value="">Select vehicle...</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Type *</label>
              <select className="select" value={expenseForm.type} onChange={e => setExpenseForm(f => ({ ...f, type: e.target.value }))}>
                {EXPENSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Amount (₹) *</label>
              <input className="input" type="number" min="0" value={expenseForm.amount} onChange={e => setExpenseForm(f => ({ ...f, amount: parseFloat(e.target.value) }))} required />
            </div>
          </div>
          <div>
            <label className="label">Description *</label>
            <input className="input" value={expenseForm.description} onChange={e => setExpenseForm(f => ({ ...f, description: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Date</label>
            <input className="input" type="date" value={expenseForm.date} onChange={e => setExpenseForm(f => ({ ...f, date: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? <><div className="spinner" /> Saving...</> : 'Log Expense'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setExpenseModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
