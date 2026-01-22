import { useAuth } from '@/contexts/AuthContext';
import Dashboard from './Dashboard';
import ManagerDashboard from './ManagerDashboard';

export default function DashboardRouter() {
  const { user } = useAuth();
  
  if (user?.role === 'manager') {
    return <ManagerDashboard />;
  }
  
  return <Dashboard />;
}
