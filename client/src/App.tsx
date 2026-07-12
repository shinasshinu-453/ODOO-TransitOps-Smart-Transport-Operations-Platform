import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './store/authContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { OrgSetupPage } from './pages/OrgSetupPage';
import { DashboardPage } from './pages/DashboardPage';
import { DriverDashboard } from './pages/DriverDashboard';
import { FinanceDashboard } from './pages/FinanceDashboard';
import { SafetyDashboard } from './pages/SafetyDashboard';
import { VehiclesPage } from './pages/VehiclesPage';
import { DriversPage } from './pages/DriversPage';
import { TripsPage } from './pages/TripsPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { FuelExpensePage } from './pages/FuelExpensePage';
import { ReportsPage } from './pages/ReportsPage';
import { DepotsPage } from './pages/DepotsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { TeamPage } from './pages/TeamPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>;
}

/** Dispatches to the correct dashboard based on the user's role */
function RoleDashboard() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'DRIVER') return <DriverDashboard />;
  if (user.role === 'FINANCIAL_ANALYST') return <FinanceDashboard />;
  if (user.role === 'SAFETY_OFFICER') return <SafetyDashboard />;
  return <DashboardPage />; // FLEET_MANAGER
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><OrgSetupPage /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<RoleDashboard />} />
        <Route path="vehicles" element={<VehiclesPage />} />
        <Route path="drivers" element={<DriversPage />} />
        <Route path="trips" element={<TripsPage />} />
        <Route path="maintenance" element={<MaintenancePage />} />
        <Route path="fuel-expense" element={<FuelExpensePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="depots" element={<DepotsPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="audit-log" element={<AuditLogPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
