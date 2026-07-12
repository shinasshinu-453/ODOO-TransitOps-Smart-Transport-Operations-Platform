import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend, AreaChart, Area,
} from 'recharts';
import { reportsApi } from '../lib/api';
import { formatCurrency, downloadCsvBlob } from '../lib/utils';

interface FuelEfficiency {
  tripId: string;
  vehicleName: string;
  vehicleType: string;
  registrationNumber: string;
  actualDistanceKm: number;
  fuelConsumedLiters: number;
  fuelEfficiency: number | null;
  completedAt: string;
}

interface Utilization {
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  status: string;
  region: string;
  totalTrips: number;
  totalDistanceKm: number;
}

interface OpCost {
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  type: string;
  region: string;
  fuelCost: number;
  maintenanceCost: number;
  totalOperationalCost: number;
}

interface ROI {
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  acquisitionCost: number;
  totalRevenue: number;
  fuelCost: number;
  maintenanceCost: number;
  profit: number;
  roi: number;
}

const CHART_COLORS = ['#6366f1', '#22d3ee', '#10b981', '#f59e0b', '#ef4444', '#a78bfa'];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-2 border border-white/10 rounded-xl p-3 shadow-2xl text-xs">
      <p className="font-semibold text-slate-200 mb-2">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: <strong>{typeof p.value === 'number' && p.value > 1000 ? formatCurrency(p.value) : p.value}</strong></p>
      ))}
    </div>
  );
};

export function ReportsPage() {
  const [tab, setTab] = useState<'fuel' | 'utilization' | 'cost' | 'roi'>('fuel');
  const [fuelData, setFuelData] = useState<FuelEfficiency[]>([]);
  const [utilData, setUtilData] = useState<Utilization[]>([]);
  const [costData, setCostData] = useState<OpCost[]>([]);
  const [roiData, setRoiData] = useState<ROI[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      reportsApi.fuelEfficiency(),
      reportsApi.utilization(),
      reportsApi.operationalCost(),
      reportsApi.roi(),
    ]).then(([fe, ut, oc, r]) => {
      setFuelData(fe.data);
      setUtilData(ut.data);
      setCostData(oc.data);
      setRoiData(r.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleExport = async (report: string) => {
    try {
      const res = await reportsApi.export(report);
      downloadCsvBlob(res.data, `${report}-report.csv`);
    } catch {
      alert('Export failed');
    }
  };

  const tabs = [
    { key: 'fuel', label: 'Fuel Efficiency' },
    { key: 'utilization', label: 'Fleet Utilization' },
    { key: 'cost', label: 'Operational Cost' },
    { key: 'roi', label: 'ROI Analysis' },
  ] as const;

  const axisStyle = { fill: '#94a3b8', fontSize: 11 };

  return (
    <div className="space-y-6">
      <div className="section-header">
        <div>
          <h1 className="section-title">Reports & Analytics</h1>
          <p className="text-slate-400 text-sm">Performance metrics and export</p>
        </div>
        <button onClick={() => handleExport(tab === 'fuel' ? 'fuel-efficiency' : tab === 'utilization' ? 'utilization' : tab === 'cost' ? 'operational-cost' : 'roi')}
                className="btn-secondary">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 p-1 rounded-xl w-fit flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t.key ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center h-64 items-center"><div className="spinner w-8 h-8" /></div>
      ) : (
        <div className="space-y-6">
          {/* ── Fuel Efficiency ── */}
          {tab === 'fuel' && (
            <>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">Fuel Efficiency (km/L) per Trip</h2>
                {fuelData.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-8">No completed trips with fuel data yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={fuelData.filter(d => d.fuelEfficiency != null)} margin={{ left: 0, right: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="registrationNumber" tick={axisStyle} />
                      <YAxis tick={axisStyle} unit=" km/L" />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="fuelEfficiency" name="Efficiency" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
              {/* Summary stats */}
              {fuelData.length > 0 && (
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: 'Best Efficiency', value: `${Math.max(...fuelData.filter(d => d.fuelEfficiency != null).map(d => d.fuelEfficiency!)).toFixed(2)} km/L` },
                    { label: 'Avg Efficiency', value: `${(fuelData.filter(d => d.fuelEfficiency != null).reduce((s, d) => s + d.fuelEfficiency!, 0) / fuelData.filter(d => d.fuelEfficiency != null).length).toFixed(2)} km/L` },
                    { label: 'Total Trips Analyzed', value: fuelData.length },
                  ].map(({ label, value }) => (
                    <div key={label} className="card p-4">
                      <p className="text-xs text-slate-500 uppercase">{label}</p>
                      <p className="text-xl font-bold text-slate-100 mt-1">{value}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── Utilization ── */}
          {tab === 'utilization' && (
            <>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">Total Distance per Vehicle (km)</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={utilData} margin={{ left: 0, right: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="registrationNumber" tick={axisStyle} />
                    <YAxis tick={axisStyle} unit=" km" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="totalDistanceKm" name="Distance" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">Total Trips per Vehicle</h2>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={utilData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="vehicleName" tick={axisStyle} />
                    <YAxis tick={axisStyle} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="totalTrips" name="Trips" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {/* ── Operational Cost ── */}
          {tab === 'cost' && (
            <>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">Fuel vs Maintenance Cost per Vehicle</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={costData} margin={{ left: 20, right: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="registrationNumber" tick={axisStyle} />
                    <YAxis tick={axisStyle} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                    <Bar dataKey="fuelCost" name="Fuel Cost" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} stackId="a" />
                    <Bar dataKey="maintenanceCost" name="Maintenance" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Total Fuel Spend', value: formatCurrency(costData.reduce((s, d) => s + d.fuelCost, 0)) },
                  { label: 'Total Maintenance', value: formatCurrency(costData.reduce((s, d) => s + d.maintenanceCost, 0)) },
                  { label: 'Grand Total OpCost', value: formatCurrency(costData.reduce((s, d) => s + d.totalOperationalCost, 0)) },
                ].map(({ label, value }) => (
                  <div key={label} className="card p-4">
                    <p className="text-xs text-slate-500 uppercase">{label}</p>
                    <p className="text-xl font-bold text-slate-100 mt-1">{value}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ── ROI ── */}
          {tab === 'roi' && (
            <>
              <div className="card p-4 border-brand-500/20 bg-brand-500/5 text-xs text-brand-400">
                💡 ROI = (Revenue − Fuel − Maintenance) / Acquisition Cost × 100. Revenue is captured per trip as <strong>revenueAmount</strong>.
              </div>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">ROI % per Vehicle</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={roiData} margin={{ left: 20, right: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="registrationNumber" tick={axisStyle} />
                    <YAxis tick={axisStyle} unit="%" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="roi" name="ROI (%)" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]}
                         label={{ position: 'top', style: { fontSize: 10, fill: '#94a3b8' } }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="card p-6">
                <h2 className="text-sm font-semibold text-slate-400 mb-4">Revenue vs Cost</h2>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={roiData} margin={{ left: 20, right: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="vehicleName" tick={axisStyle} />
                    <YAxis tick={axisStyle} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                    <Area type="monotone" dataKey="totalRevenue" name="Revenue" stroke={CHART_COLORS[2]} fill={`${CHART_COLORS[2]}33`} />
                    <Area type="monotone" dataKey="fuelCost" name="Fuel Cost" stroke={CHART_COLORS[0]} fill={`${CHART_COLORS[0]}33`} />
                    <Area type="monotone" dataKey="maintenanceCost" name="Maintenance" stroke={CHART_COLORS[3]} fill={`${CHART_COLORS[3]}33`} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
