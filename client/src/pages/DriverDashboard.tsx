import { useState, useEffect } from 'react';
import { dashboardApi } from '../lib/api';
import { useAuth } from '../store/authContext';

interface DriverDashData {
  driver: { name: string; status: string; safetyScore: number; dailyDutyHoursUsed: number; licenseExpiryDate: string; depot?: { name: string } };
  currentTrip: { id: string; source?: string; destination?: string; vehicle: { name: string }; stops: { location: string; status: string }[] } | null;
  tripsThisWeek: number;
  completedThisWeek: number;
  totalDistanceThisWeek: number;
  fuelCostThisMonth: number;
  fuelLitersThisMonth: number;
}

const cardStyle = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 16,
  padding: 24,
};

export function DriverDashboard() {
  const { user, org } = useAuth();
  const [data, setData] = useState<DriverDashData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.driver().then(r => setData(r.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  const licenseExpiry = data ? new Date(data.driver.licenseExpiryDate) : null;
  const daysToExpiry = licenseExpiry ? Math.ceil((licenseExpiry.getTime() - Date.now()) / 86400000) : 0;

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, color: '#94a3b8' }}>
      <div style={{ textAlign: 'center' }}><div style={{ fontSize: 40, marginBottom: 12 }}>🔄</div><p>Loading your dashboard...</p></div>
    </div>
  );

  return (
    <div style={{ padding: 32 }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#f1f5f9', fontSize: 28, fontWeight: 800, margin: 0 }}>
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p style={{ color: '#64748b', marginTop: 4 }}>{org?.name} · Driver Dashboard</p>
      </div>

      {data ? (
        <>
          {/* Status + License Alert */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 28 }}>
            <div style={{ ...cardStyle, borderColor: data.driver.status === 'ON_TRIP' ? 'rgba(59,130,246,0.4)' : 'rgba(34,197,94,0.3)' }}>
              <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>STATUS</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: data.driver.status === 'ON_TRIP' ? '#60a5fa' : '#4ade80' }}>
                {data.driver.status.replace('_', ' ')}
              </div>
              {data.driver.depot && <div style={{ color: '#475569', fontSize: 12, marginTop: 4 }}>📍 {data.driver.depot.name}</div>}
            </div>

            <div style={{ ...cardStyle, borderColor: data.driver.safetyScore >= 80 ? 'rgba(34,197,94,0.3)' : data.driver.safetyScore >= 60 ? 'rgba(234,179,8,0.3)' : 'rgba(239,68,68,0.3)' }}>
              <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>SAFETY SCORE</div>
              <div style={{ fontSize: 32, fontWeight: 800, color: data.driver.safetyScore >= 80 ? '#4ade80' : data.driver.safetyScore >= 60 ? '#facc15' : '#f87171' }}>
                {data.driver.safetyScore}
              </div>
              <div style={{ color: '#475569', fontSize: 12 }}>out of 100</div>
            </div>

            <div style={{ ...cardStyle, borderColor: daysToExpiry <= 30 ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.08)' }}>
              <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>LICENSE EXPIRY</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: daysToExpiry <= 30 ? '#f87171' : '#f1f5f9' }}>
                {daysToExpiry <= 0 ? '⚠️ EXPIRED' : `${daysToExpiry}d`}
              </div>
              <div style={{ color: '#475569', fontSize: 12 }}>{licenseExpiry?.toLocaleDateString()}</div>
            </div>

            <div style={{ ...cardStyle }}>
              <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>DUTY HOURS TODAY</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#f1f5f9' }}>
                {data.driver.dailyDutyHoursUsed.toFixed(1)}h
              </div>
              <div style={{ color: '#475569', fontSize: 12 }}>of 10h limit</div>
              <div style={{ marginTop: 8, height: 4, background: '#1e293b', borderRadius: 2 }}>
                <div style={{ height: '100%', width: `${Math.min(100, (data.driver.dailyDutyHoursUsed / 10) * 100)}%`, background: data.driver.dailyDutyHoursUsed >= 8 ? '#f87171' : '#3b82f6', borderRadius: 2, transition: 'width 0.3s' }} />
              </div>
            </div>
          </div>

          {/* Current Trip */}
          {data.currentTrip ? (
            <div style={{ ...cardStyle, borderColor: 'rgba(59,130,246,0.4)', marginBottom: 28 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 700, margin: 0 }}>🚛 Active Trip</h3>
                <span style={{ background: 'rgba(59,130,246,0.2)', color: '#60a5fa', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>DISPATCHED</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
                <div><div style={{ color: '#64748b', fontSize: 12 }}>From</div><div style={{ color: '#f1f5f9', fontWeight: 600 }}>{data.currentTrip.source || data.currentTrip.stops?.[0]?.location || '—'}</div></div>
                <div><div style={{ color: '#64748b', fontSize: 12 }}>To</div><div style={{ color: '#f1f5f9', fontWeight: 600 }}>{data.currentTrip.destination || data.currentTrip.stops?.[data.currentTrip.stops.length - 1]?.location || '—'}</div></div>
                <div><div style={{ color: '#64748b', fontSize: 12 }}>Vehicle</div><div style={{ color: '#f1f5f9', fontWeight: 600 }}>{data.currentTrip.vehicle.name}</div></div>
              </div>
              {data.currentTrip.stops?.length > 0 && (
                <div>
                  <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Stop Timeline</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {data.currentTrip.stops.map((s, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, background: s.status === 'ARRIVED' || s.status === 'DEPARTED' ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.05)', color: s.status === 'ARRIVED' || s.status === 'DEPARTED' ? '#4ade80' : '#64748b', border: `2px solid ${s.status === 'ARRIVED' ? '#4ade80' : '#334155'}` }}>{i + 1}</div>
                        <span style={{ color: s.status === 'PENDING' ? '#94a3b8' : '#f1f5f9', fontWeight: s.status !== 'PENDING' ? 600 : 400 }}>{s.location}</span>
                        {s.status !== 'PENDING' && <span style={{ color: '#4ade80', fontSize: 12 }}>✓ {s.status}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ ...cardStyle, marginBottom: 28, textAlign: 'center', padding: '40px 24px', color: '#475569' }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>🏁</div>
              <p style={{ margin: 0 }}>No active trip. Awaiting dispatch.</p>
            </div>
          )}

          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
            {[
              { label: 'TRIPS THIS WEEK', value: data.tripsThisWeek, icon: '📅' },
              { label: 'COMPLETED', value: data.completedThisWeek, icon: '✅' },
              { label: 'DISTANCE (WEEK)', value: `${data.totalDistanceThisWeek.toFixed(0)} km`, icon: '📏' },
              { label: 'FUEL COST (MONTH)', value: `₹${data.fuelCostThisMonth.toLocaleString()}`, icon: '⛽' },
            ].map(s => (
              <div key={s.label} style={cardStyle}>
                <div style={{ fontSize: 24, marginBottom: 8 }}>{s.icon}</div>
                <div style={{ color: '#64748b', fontSize: 11, fontWeight: 600, letterSpacing: 1 }}>{s.label}</div>
                <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginTop: 4 }}>{s.value}</div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '60px 24px', color: '#64748b' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>👤</div>
          <p>No driver profile linked to your account. Contact your Fleet Manager.</p>
        </div>
      )}
    </div>
  );
}
