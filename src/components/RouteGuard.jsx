import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth/AuthContext';
import { isUserRole, normalizeRole } from '../types';

export function ProtectedRoute({ roles }) {
  const { token, user } = useAuth();
  const location = useLocation();
  if (!token || !user) return <Navigate to="/login" replace state={{ from: location }} />;
  const role = normalizeRole(user);
  if (!isUserRole(role)) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
