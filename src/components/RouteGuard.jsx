import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth/AuthContext';
import { normalizeRole } from '../types';

export function ProtectedRoute({ roles }) {
  const { token, user } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
  const role = normalizeRole(user);
  if (roles && !roles.includes(role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
