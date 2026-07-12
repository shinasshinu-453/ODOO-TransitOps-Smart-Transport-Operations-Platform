import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Truck, Users, Route, Wrench,
  Fuel, BarChart3, LogOut, Zap, ChevronRight,
  Building2, ClipboardList, Menu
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

interface SidebarProps {
  dark: boolean;
  onToggleDark: () => void;
}

export function Sidebar({ }: SidebarProps) {
  const { org, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleNav = navItems.filter(item => hasRole(...(item.roles as Parameters<typeof hasRole>)));

  return (
    <aside className={cn(
      'flex flex-col h-screen bg-white border-r border-gray-200 transition-all duration-300 flex-shrink-0 z-20 relative',
      collapsed ? 'w-16' : 'w-64'
    )}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-gray-200">
        <div className="flex-shrink-0 w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center shadow-sm">
          <Zap className="w-4 h-4 text-white fill-current" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden whitespace-nowrap">
            <p className="font-bold text-gray-900 text-lg tracking-tight leading-tight">TransitOps</p>
            {org && <p className="text-[11px] font-medium text-gray-500 truncate">{org.name}</p>}
          </div>
        )}
      </div>

      <button
        onClick={() => setCollapsed(c => !c)}
        className="absolute -right-3 top-20 bg-white border border-gray-200 text-gray-400 hover:text-brand-600 rounded-full p-1 shadow-sm transition-transform z-30"
      >
        <ChevronRight className={cn("w-4 h-4 transition-transform", !collapsed && "rotate-180")} />
      </button>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
        {visibleNav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => cn('sidebar-item group', isActive && 'active')}
            title={collapsed ? label : undefined}
          >
            <Icon className={cn("w-5 h-5 flex-shrink-0 transition-colors group-hover:text-brand-600")} />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-gray-200">
        <button 
          onClick={handleLogout} 
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 transition-colors"
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
