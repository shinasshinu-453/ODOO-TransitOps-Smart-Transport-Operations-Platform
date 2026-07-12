import { useState, useEffect } from 'react';
import { orgsApi } from '../lib/api';
import { useAuth } from '../store/authContext';

interface Depot { id: string; name: string; region: string; address: string; _count?: { vehicles: number; drivers: number } }

const cardStyle = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 24 };
const inputStyle = { width: '100%', padding: '11px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#f1f5f9', fontSize: 14, boxSizing: 'border-box' as const, outline: 'none' };

export function DepotsPage() {
  const { org } = useAuth();
  const [depots, setDepots] = useState<Depot[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', region: '', address: '' });
  const [saving, setSaving] = useState(false);

  const load = () => orgsApi.depots().then(r => setDepots(r.data)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await orgsApi.createDepot(form);
      setForm({ name: '', region: '', address: '' });
      setShowForm(false);
      load();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ padding: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ color: '#f1f5f9', fontSize: 26, fontWeight: 800, margin: 0 }}>Depots 🏭</h1>
          <p style={{ color: '#64748b', marginTop: 4 }}>{org?.name} — sub-locations for fleet partitioning</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} style={{ padding: '10px 22px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', border: 'none', borderRadius: 10, color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>
          + New Depot
        </button>
      </div>

      {showForm && (
        <div style={{ ...cardStyle, marginBottom: 28, borderColor: 'rgba(59,130,246,0.3)' }}>
          <h3 style={{ color: '#f1f5f9', marginTop: 0, marginBottom: 20 }}>Create Depot</h3>
          <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ color: '#94a3b8', fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>DEPOT NAME</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Kochi Main Depot" required style={inputStyle} />
            </div>
            <div>
              <label style={{ color: '#94a3b8', fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>REGION</label>
              <input value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} placeholder="South Kerala" required style={inputStyle} />
            </div>
            <div>
              <label style={{ color: '#94a3b8', fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>ADDRESS</label>
              <input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="NH-66, Edapally" style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ padding: '9px 20px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 9, color: '#94a3b8', cursor: 'pointer' }}>Cancel</button>
              <button type="submit" disabled={saving} style={{ padding: '9px 20px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', border: 'none', borderRadius: 9, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Creating...' : 'Create'}</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 60 }}>Loading depots...</div>
      ) : depots.length === 0 ? (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '60px 24px', color: '#475569' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏭</div>
          <p>No depots yet. Create your first depot to start partitioning your fleet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
          {depots.map(d => (
            <div key={d.id} style={{ ...cardStyle, transition: 'border-color 0.2s', cursor: 'default' }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(59,130,246,0.4)')}
              onMouseLeave={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <h3 style={{ color: '#f1f5f9', margin: 0, fontSize: 17, fontWeight: 700 }}>{d.name}</h3>
                  <span style={{ color: '#64748b', fontSize: 13 }}>📍 {d.region}</span>
                </div>
                <div style={{ background: 'rgba(59,130,246,0.15)', borderRadius: 8, padding: '4px 10px', color: '#60a5fa', fontSize: 12, fontWeight: 600 }}>DEPOT</div>
              </div>
              {d.address && <p style={{ color: '#475569', fontSize: 13, marginBottom: 16 }}>{d.address}</p>}
              <div style={{ display: 'flex', gap: 20 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#60a5fa', fontSize: 22, fontWeight: 800 }}>{d._count?.vehicles ?? 0}</div>
                  <div style={{ color: '#475569', fontSize: 11 }}>Vehicles</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#a78bfa', fontSize: 22, fontWeight: 800 }}>{d._count?.drivers ?? 0}</div>
                  <div style={{ color: '#475569', fontSize: 11 }}>Drivers</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
