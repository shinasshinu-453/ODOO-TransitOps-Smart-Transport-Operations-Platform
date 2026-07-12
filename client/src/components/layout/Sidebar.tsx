import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Truck, Users, Route, Wrench,
  Fuel, BarChart3, LogOut, Zap, Moon, Sun, ChevronRight,
  Building2, ClipboardList,
} from 'lucide-react';
import { useAuth } from '../../store/authContext';
import { cn } from '../../lib/utils';
import { useState } from 'react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', roles: ['FLEET_MANAGER', 'DRIVER', 'SAFETY_OFFICER', 'FINANCIAL_ANALYST'] },
  { to: '/vehicles', icon: Truck, label: 'Vehicles', roles: ['FLEET_MANAGER', 'FINANCIAL_ANALYST'] },
  { to: '/drivers', icon: Users, label: 'Drivers', roles: ['FLEET_MANAGER', 'SAFETY_OFFICER'] },
  { to: '/trips', icon: Route, label: 'Trips', roles: ['FLEET_MANAGER', 'DRIVER'] },
  { to: '/maintenance', icon: Wrench, label: 'Maintenance', roles: ['FLEET_MANAGER', 'SAFETY_OFFICER', 'FINANCIAL_ANALYST'] },
  { to: '/fuel-expense', icon: Fuel, label: 'Fuel & Expense', roles: ['FLEET_MANAGER', 'DRIVER', 'FINANCIAL_ANALYST'] },
  { to: '/reports', icon: BarChart3, label: 'Reports', roles: ['FLEET_MANAGER', 'SAFETY_OFFICER', 'FINANCIAL_ANALYST'] },
  { to: '/depots', icon: Building2, label: 'Depots', roles: ['FLEET_MANAGER'] },
  { to: '/team', icon: Users, label: 'Team', roles: ['FLEET_MANAGER'] },
  { to: '/audit-log', icon: ClipboardList, label: 'Audit Log', roles: ['FLEET_MANAGER'] },
];

const roleColors: Record<string, string> = {
  FLEET_MANAGER: 'text-brand-400 bg-brand-500/20',
  DRIVER: 'text-emerald-400 bg-emerald-500/20',
  SAFETY_OFFICER: 'text-amber-400 bg-amber-500/20',
  FINANCIAL_ANALYST: 'text-purple-400 bg-purple-500/20',
};

const roleLabels: Record<string, string> = {
  FLEET_MANAGER: 'Fleet Manager',
  DRIVER: 'Driver',
  SAFETY_OFFICER: 'Safety Officer',
  FINANCIAL_ANALYST: 'Financial Analyst',
};

interface SidebarProps {
  dark: boolean;
  onToggleDark: () => void;
}

export function Sidebar({ dark, onToggleDark }: SidebarProps) {
  const { user, org, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleNav = navItems.filter(item => hasRole(...(item.roles as Parameters<typeof hasRole>)));

  return (
    <aside className={cn(
      'flex flex-col h-screen bg-surface-1 border-r border-white/10 transition-all duration-300 flex-shrink-0',
      collapsed ? 'w-16' : 'w-64'
    )}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <div className="flex-shrink-0 w-9 h-9 bg-gradient-to-br from-brand-500 to-brand-700 rounded-xl flex items-center justify-center shadow-lg shadow-brand-900/50">
          <Zap className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="font-extrabold text-slate-100 text-sm tracking-tight">TransitOps</p>
            {org ? (
              <p className="text-[10px] text-brand-400 truncate max-w-[140px]" title={org.name}>{org.name}</p>
            ) : (
              <p className="text-[10px] text-slate-500 uppercase tracking-widest">Fleet Platform</p>
            )}
          </div>
        )}
        <button
          onClick={() => setCollapsed(c => !c)}
          className={cn('ml-auto btn-icon btn-ghost text-slate-500', collapsed && 'rotate-180')}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {visibleNav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => cn('sidebar-item', isActive && 'active')}
            title={collapsed ? label : undefined}
          >
            <Icon className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Bottom */}
      <div className="border-t border-white/10 p-3 space-y-2">
        {/* Dark mode toggle */}
        <button
          onClick={onToggleDark}
          className="sidebar-item w-full"
          title={collapsed ? (dark ? 'Light Mode' : 'Dark Mode') : undefined}
        >
          {dark ? <Sun className="w-5 h-5 flex-shrink-0" /> : <Moon className="w-5 h-5 flex-shrink-0" />}
          {!collapsed && <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>}
        </button>

        {/* User info */}
        {!collapsed && user && (
          <div className="px-3 py-2 rounded-xl bg-surface-2 border border-white/10">
            <p className="text-sm font-semibold text-slate-200 truncate">{user.name}</p>
            <span className={cn('text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mt-0.5 inline-block', roleColors[user.role])}>
              {roleLabels[user.role]}
            </span>
          </div>
        )}

        <button onClick={handleLogout} className="sidebar-item w-full text-red-400 hover:text-red-300 hover:bg-red-500/10">
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
