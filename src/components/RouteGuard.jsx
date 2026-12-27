import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth/AuthContext';
import { isUserRole, normalizeRole } from '../types';
import { Spinner } from './UI';

export function ProtectedRoute({ roles }) {
  const { token, user, authReady, authError } = useAuth();
  const location = useLocation();
  if (!authReady) return <main className="inner-page"><div className="content-shell"><Spinner label="Restoring your session..." /></div></main>;
  if (!token || !user) return <Navigate to="/login" replace state={{ from: location, ...(authError ? { sessionError: authError } : {}) }} />;
  const role = normalizeRole(user);
  if (!isUserRole(role)) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
