import { useState, useEffect } from 'react';
import { dashboardApi, fuelExpenseApi } from '../lib/api';
import { useAuth } from '../store/authContext';

interface FinanceData {
  totalOpCost: number;
  byCategory: { fuel: number; maintenance: number; toll: number; other: number };
  top5ExpensiveVehicles: { id: string; name: string; cost: number }[];
  pendingApprovals: number;
  totalFuelLiters: number;
  period: { start: string; end: string };
}

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 24 };

export function FinanceDashboard() {
  const { org } = useAuth();
  const [data, setData] = useState<FinanceData | null>(null);
  const [pendingExpenses, setPendingExpenses] = useState<{ id: string; description: string; amount: number; vehicle: { name: string } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string>('');

  useEffect(() => {
    Promise.all([
      dashboardApi.finance(),
      fuelExpenseApi.listExpenses({ approvalStatus: 'PENDING_APPROVAL' }),
    ]).then(([dash, exp]) => {
      setData(dash.data);
      setPendingExpenses(exp.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleApprove = async (id: string, action: 'approve' | 'reject') => {
    setApproving(id);
    try {
      if (action === 'approve') await fuelExpenseApi.approveExpense(id);
      else await fuelExpenseApi.rejectExpense(id);
      setPendingExpenses(pe => pe.filter(e => e.id !== id));
      if (data) setData({ ...data, pendingApprovals: data.pendingApprovals - 1 });
    } catch (e) { console.error(e); }
    finally { setApproving(''); }
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, color: '#94a3b8' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 40 }}>💹</div><p>Loading finance data...</p></div></div>;

  const categories = data ? [
    { label: 'Fuel', value: data.byCategory.fuel, color: '#3b82f6', icon: '⛽' },
    { label: 'Maintenance', value: data.byCategory.maintenance, color: '#8b5cf6', icon: '🔧' },
    { label: 'Toll', value: data.byCategory.toll, color: '#f59e0b', icon: '🛣️' },
    { label: 'Other', value: data.byCategory.other, color: '#6b7280', icon: '📋' },
  ] : [];

  const maxCost = Math.max(...categories.map(c => c.value), 1);

  return (
    <div style={{ padding: 32 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#f1f5f9', fontSize: 28, fontWeight: 800, margin: 0 }}>Finance Dashboard 💹</h1>
        <p style={{ color: '#64748b', marginTop: 4 }}>{org?.name} · {data ? `${new Date(data.period.start).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}` : 'This Month'}</p>
      </div>

      {/* Top KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 28 }}>
        {[
          { label: 'TOTAL OP COST', value: `₹${(data?.totalOpCost ?? 0).toLocaleString()}`, icon: '💸', color: '#f87171' },
          { label: 'FUEL (LITERS)', value: `${(data?.totalFuelLiters ?? 0).toFixed(0)} L`, icon: '⛽', color: '#60a5fa' },
          { label: 'PENDING APPROVALS', value: data?.pendingApprovals ?? 0, icon: '⏳', color: '#facc15', alert: (data?.pendingApprovals ?? 0) > 0 },
          { label: 'AVG COST/VEHICLE', value: data && data.top5ExpensiveVehicles.length > 0 ? `₹${Math.round(data.totalOpCost / Math.max(1, data.top5ExpensiveVehicles.length)).toLocaleString()}` : '₹0', icon: '🚛', color: '#a78bfa' },
        ].map(k => (
          <div key={k.label} style={{ ...card, borderColor: k.alert ? 'rgba(250,204,21,0.4)' : 'rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, letterSpacing: 1, marginBottom: 8 }}>{k.label}</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: k.color }}>{k.value}</div>
              </div>
              <span style={{ fontSize: 28 }}>{k.icon}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 28 }}>
        {/* Cost breakdown */}
        <div style={card}>
          <h3 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Cost by Category</h3>
          {categories.map(c => (
            <div key={c.label} style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#94a3b8', fontSize: 14 }}>{c.icon} {c.label}</span>
                <span style={{ color: '#f1f5f9', fontWeight: 600, fontSize: 14 }}>₹{c.value.toLocaleString()}</span>
              </div>
              <div style={{ height: 8, background: '#1e293b', borderRadius: 4 }}>
                <div style={{ height: '100%', width: `${(c.value / maxCost) * 100}%`, background: c.color, borderRadius: 4, transition: 'width 0.6s ease' }} />
              </div>
            </div>
          ))}
        </div>

        {/* Top 5 expensive vehicles */}
        <div style={card}>
          <h3 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Top 5 Expensive Vehicles</h3>
          {(data?.top5ExpensiveVehicles ?? []).map((v, i) => (
            <div key={v.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: i < 4 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: `rgba(139,92,246,${0.4 - i * 0.06})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#a78bfa' }}>{i + 1}</div>
                <span style={{ color: '#e2e8f0', fontSize: 14 }}>{v.name}</span>
              </div>
              <span style={{ color: '#f87171', fontWeight: 700, fontSize: 14 }}>₹{v.cost.toLocaleString()}</span>
            </div>
          ))}
          {(data?.top5ExpensiveVehicles ?? []).length === 0 && <p style={{ color: '#475569', textAlign: 'center' }}>No data yet</p>}
        </div>
      </div>

      {/* Pending Approvals */}
      {pendingExpenses.length > 0 && (
        <div style={card}>
          <h3 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>⏳ Pending Expense Approvals</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pendingExpenses.map(e => (
              <div key={e.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', background: 'rgba(250,204,21,0.05)', border: '1px solid rgba(250,204,21,0.2)', borderRadius: 12 }}>
                <div>
                  <div style={{ color: '#f1f5f9', fontWeight: 600, fontSize: 15 }}>{e.description}</div>
                  <div style={{ color: '#64748b', fontSize: 13 }}>{e.vehicle?.name}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ color: '#facc15', fontWeight: 800, fontSize: 18 }}>₹{e.amount.toLocaleString()}</span>
                  <button onClick={() => handleApprove(e.id, 'approve')} disabled={approving === e.id} style={{ padding: '8px 16px', background: 'rgba(34,197,94,0.2)', border: '1px solid rgba(34,197,94,0.4)', borderRadius: 8, color: '#4ade80', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>✓ Approve</button>
                  <button onClick={() => handleApprove(e.id, 'reject')} disabled={approving === e.id} style={{ padding: '8px 16px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: '#f87171', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>✕ Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
