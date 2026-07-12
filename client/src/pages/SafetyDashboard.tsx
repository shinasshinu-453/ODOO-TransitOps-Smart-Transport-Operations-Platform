import { useState, useEffect } from 'react';
import { dashboardApi } from '../lib/api';
import { useAuth } from '../store/authContext';

interface SafetyData {
  totalDrivers: number;
  suspendedDrivers: number;
  expiringLicenses: number;
  belowThresholdCount: number;
  safetyScoreThreshold: number;
  avgSafetyScore: number;
  expiringLicenseList: { id: string; name: string; licenseExpiryDate: string; safetyScore: number }[];
  belowThresholdDrivers: { id: string; name: string; safetyScore: number }[];
}

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 24 };

export function SafetyDashboard() {
  const { org } = useAuth();
  const [data, setData] = useState<SafetyData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.safety().then(r => setData(r.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, color: '#94a3b8' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 40 }}>🛡️</div><p>Loading safety data...</p></div></div>;

  const kpis = data ? [
    { label: 'TOTAL DRIVERS', value: data.totalDrivers, icon: '👥', color: '#60a5fa', alert: false },
    { label: 'SUSPENDED', value: data.suspendedDrivers, icon: '🚫', color: '#f87171', alert: data.suspendedDrivers > 0 },
    { label: 'LICENSE EXPIRING ≤30d', value: data.expiringLicenses, icon: '📄', color: '#facc15', alert: data.expiringLicenses > 0 },
    { label: 'BELOW SCORE THRESHOLD', value: data.belowThresholdCount, icon: '⚠️', color: '#fb923c', alert: data.belowThresholdCount > 0 },
    { label: 'AVG SAFETY SCORE', value: `${data.avgSafetyScore}/100`, icon: '🏅', color: data.avgSafetyScore >= 80 ? '#4ade80' : data.avgSafetyScore >= 60 ? '#facc15' : '#f87171', alert: false },
  ] : [];

  return (
    <div style={{ padding: 32 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#f1f5f9', fontSize: 28, fontWeight: 800, margin: 0 }}>Safety Dashboard 🛡️</h1>
        <p style={{ color: '#64748b', marginTop: 4 }}>{org?.name} · Score threshold: {data?.safetyScoreThreshold ?? 60}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 32 }}>
        {kpis.map(k => (
          <div key={k.label} style={{ ...card, borderColor: k.alert ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.08)' }}>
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

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Expiring Licenses */}
        <div style={card}>
          <h3 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>📄 Licenses Expiring Soon</h3>
          {(data?.expiringLicenseList ?? []).length === 0 ? (
            <p style={{ color: '#4ade80', fontSize: 14 }}>✓ All licenses current</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.expiringLicenseList.map(d => {
                const days = Math.ceil((new Date(d.licenseExpiryDate).getTime() - Date.now()) / 86400000);
                return (
                  <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(250,204,21,0.06)', border: '1px solid rgba(250,204,21,0.2)', borderRadius: 10 }}>
                    <div>
                      <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{d.name}</div>
                      <div style={{ color: '#64748b', fontSize: 12 }}>Score: {d.safetyScore}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: days <= 7 ? '#f87171' : '#facc15', fontWeight: 700 }}>{days}d</div>
                      <div style={{ color: '#475569', fontSize: 11 }}>{new Date(d.licenseExpiryDate).toLocaleDateString()}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Below Threshold Drivers */}
        <div style={card}>
          <h3 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>⚠️ Below Safety Threshold ({data?.safetyScoreThreshold})</h3>
          {(data?.belowThresholdDrivers ?? []).length === 0 ? (
            <p style={{ color: '#4ade80', fontSize: 14 }}>✓ All drivers above threshold</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.belowThresholdDrivers.map(d => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10 }}>
                  <span style={{ color: '#f1f5f9', fontWeight: 600 }}>{d.name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 60, height: 6, background: '#1e293b', borderRadius: 3 }}>
                      <div style={{ height: '100%', width: `${d.safetyScore}%`, background: d.safetyScore < 40 ? '#ef4444' : '#f97316', borderRadius: 3 }} />
                    </div>
                    <span style={{ color: '#f87171', fontWeight: 800, minWidth: 36 }}>{d.safetyScore}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
