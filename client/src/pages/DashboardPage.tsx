import { useEffect, useState } from 'react';
import { Truck, Users, Route, Wrench, Activity, CheckCircle, AlertTriangle, FileText, Fuel, Clock } from 'lucide-react';
import { KPICard } from '../components/KPICard';
import { dashboardApi } from '../lib/api';
import { useAuth } from '../store/authContext';

interface KPIs {
  totalVehicles: number;
  availableVehicles: number;
  onTripVehicles: number;
  inShopVehicles: number;
  retiredVehicles: number;
  activeVehicles: number;
  activeTrips: number;
  pendingTrips: number;
  driversOnDuty: number;
  totalDrivers: number;
  fleetUtilization: number;
  openMaintenanceLogs: number;
  pendingExpenses: number;
  expiringDocuments: number;
  maintenanceDue: number;
  fuelAnomalies: number;
  depots?: { id: string; name: string }[];
}

export function DashboardPage() {
  const { org } = useAuth();
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [loading, setLoading] = useState(true);
  const [depotId, setDepotId] = useState('');

  const load = (dId?: string) => dashboardApi.kpis(dId).then(r => setKpis(r.data)).catch(console.error).finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner w-8 h-8" />
      </div>
    );
  }

  const kpi = kpis!;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-100">Fleet Dashboard</h1>
        <p className="text-slate-400 mt-1">Real-time overview of your transport operations</p>
      </div>

      {/* Utilization Banner */}
      <div className="card-glass p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-1">Fleet Utilization</p>
          <div className="flex items-end gap-3">
            <span className="text-5xl font-extrabold text-slate-100">{kpi.fleetUtilization}%</span>
            <span className="text-slate-400 mb-1">of active fleet currently on trips</span>
          </div>
          <div className="mt-3 h-2 bg-surface-3 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-brand-600 to-brand-400 rounded-full transition-all duration-700"
              style={{ width: `${kpi.fleetUtilization}%` }}
            />
          </div>
        </div>
        <div className="flex-shrink-0 text-right">
          <p className="text-4xl font-bold text-brand-400">{kpi.onTripVehicles}</p>
          <p className="text-xs text-slate-500">vehicles on trip</p>
          <p className="text-xs text-slate-500">out of {kpi.activeVehicles} active</p>
        </div>
      </div>

      {/* Vehicle KPIs */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Vehicles</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Total Vehicles" value={kpi.totalVehicles} icon={Truck} iconColor="text-brand-400"
                   subtitle={`${kpi.activeVehicles} active`} />
          <KPICard title="Available" value={kpi.availableVehicles} icon={CheckCircle} iconColor="text-emerald-400" />
          <KPICard title="On Trip" value={kpi.onTripVehicles} icon={Activity} iconColor="text-blue-400" />
          <KPICard title="In Maintenance" value={kpi.inShopVehicles} icon={Wrench} iconColor="text-amber-400" />
        </div>
      </div>

      {/* Trip & Driver KPIs */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Operations</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Active Trips" value={kpi.activeTrips} icon={Route} iconColor="text-blue-400"
                   subtitle="Currently dispatched" />
          <KPICard title="Pending Trips" value={kpi.pendingTrips} icon={AlertTriangle} iconColor="text-amber-400"
                   subtitle="Awaiting dispatch" />
          <KPICard title="Drivers on Duty" value={kpi.driversOnDuty} icon={Users} iconColor="text-purple-400"
                   subtitle="Currently on trip" />
          <KPICard title="Open Maintenance" value={kpi.openMaintenanceLogs ?? 0} icon={Wrench} iconColor="text-amber-400" />
        </div>
      </div>

      {/* Alerts Section */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Alerts & Actions Required</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Expenses Pending" value={kpi.pendingExpenses ?? 0} icon={AlertTriangle}
                   iconColor={(kpi.pendingExpenses ?? 0) > 0 ? 'text-yellow-400' : 'text-slate-500'}
                   subtitle="Need approval" />
          <KPICard title="Docs Expiring ≤30d" value={kpi.expiringDocuments ?? 0} icon={FileText}
                   iconColor={(kpi.expiringDocuments ?? 0) > 0 ? 'text-red-400' : 'text-slate-500'}
                   subtitle="Insurance / PUC / Permit" />
          <KPICard title="Maintenance Due" value={kpi.maintenanceDue ?? 0} icon={Clock}
                   iconColor={(kpi.maintenanceDue ?? 0) > 0 ? 'text-orange-400' : 'text-slate-500'}
                   subtitle="Interval crossed" />
          <KPICard title="Fuel Anomalies" value={kpi.fuelAnomalies ?? 0} icon={Fuel}
                   iconColor={(kpi.fuelAnomalies ?? 0) > 0 ? 'text-red-400' : 'text-slate-500'}
                   subtitle=">25% deviation" />
        </div>
      </div>

      {/* Depot Filter */}
      {(kpi.depots?.length ?? 0) > 0 && (
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs text-slate-500 uppercase tracking-wider">Filter by Depot:</span>
          <button onClick={() => { setDepotId(''); load(); }}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${depotId === '' ? 'bg-brand-500 text-white' : 'bg-surface-2 text-slate-400 hover:bg-surface-3'}`}>
            All Depots
          </button>
          {kpi.depots?.map(d => (
            <button key={d.id} onClick={() => { setDepotId(d.id); load(d.id); }}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${depotId === d.id ? 'bg-brand-500 text-white' : 'bg-surface-2 text-slate-400 hover:bg-surface-3'}`}>
              {d.name}
            </button>
          ))}
        </div>
      )}

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-400 mb-3">Vehicle Status Breakdown</h3>
          <div className="space-y-2">
            {[
              { label: 'Available', value: kpi.availableVehicles, color: 'bg-emerald-500', total: kpi.totalVehicles },
              { label: 'On Trip', value: kpi.onTripVehicles, color: 'bg-blue-500', total: kpi.totalVehicles },
              { label: 'In Shop', value: kpi.inShopVehicles, color: 'bg-amber-500', total: kpi.totalVehicles },
              { label: 'Retired', value: kpi.retiredVehicles, color: 'bg-slate-500', total: kpi.totalVehicles },
            ].map(({ label, value, color, total }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-20 flex-shrink-0">{label}</span>
                <div className="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
                  <div className={`h-full ${color} rounded-full`} style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }} />
                </div>
                <span className="text-xs font-semibold text-slate-200 w-6 text-right">{value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-400 mb-3">Driver Status</h3>
          <div className="flex items-center justify-center gap-8 h-24">
            <div className="text-center">
              <p className="text-3xl font-bold text-blue-400">{kpi.driversOnDuty}</p>
              <p className="text-xs text-slate-500 mt-1">On Trip</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-emerald-400">{kpi.totalDrivers - kpi.driversOnDuty}</p>
              <p className="text-xs text-slate-500 mt-1">Available/Off</p>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-400 mb-3">Trip Overview</h3>
          <div className="flex items-center justify-center gap-8 h-24">
            <div className="text-center">
              <p className="text-3xl font-bold text-brand-400">{kpi.activeTrips}</p>
              <p className="text-xs text-slate-500 mt-1">Active</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-amber-400">{kpi.pendingTrips}</p>
              <p className="text-xs text-slate-500 mt-1">Pending</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
