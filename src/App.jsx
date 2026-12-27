import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from './context/auth/AuthContext';
import { ProtectedRoute } from './components/RouteGuard';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import BookingWizard from './pages/BookingWizard';
import BookingsPage from './pages/BookingsPage';
import GuideDashboard from './pages/GuideDashboard';
import AdminDashboard from './pages/AdminDashboard';
import { isUserRole, normalizeRole } from './types';
import { useLanguage } from './context/LanguageContext';

function Header() {
  const location = useLocation();
  const { user, token, signOut } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const role = normalizeRole(user);
  const isAuthenticated = Boolean(token && isUserRole(role));
  const dashPath = role === 'SUPER_ADMIN' ? '/admin' : role === 'TOUR_GUIDE' ? '/guide' : '/bookings';
  return (
    <header className="site-header">
      <div className="nav-shell">
        <Link to="/" className="brand" aria-label="TOURGO home"><span className="brand-mark">t</span><span>TOUR<span>GO</span></span></Link>
        <button className="language-toggle" onClick={toggleLanguage} aria-label={t(language === 'en' ? 'Switch to Amharic' : 'Switch to English')}>{language === 'en' ? 'አማ' : 'EN'}</button>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={t('Toggle navigation')}>{menuOpen ? '×' : '☰'}</button>
        <nav className={menuOpen ? 'nav-links nav-open' : 'nav-links'}>
          <Link to="/#stays" onClick={() => setMenuOpen(false)}>{t('Stays')}</Link>
          <Link to="/#guides" onClick={() => setMenuOpen(false)}>{t('Local guides')}</Link>
          <Link to="/#places" onClick={() => setMenuOpen(false)}>{t('Things to do')}</Link>
          {isAuthenticated ? <>
            <Link to={dashPath} onClick={() => setMenuOpen(false)}>{t(role === 'TOUR_GUIDE' ? 'My assignments' : role === 'SUPER_ADMIN' ? 'Admin' : 'My bookings')}</Link>
            <button className="nav-signin" onClick={() => { signOut(); setMenuOpen(false); }}>{t('Sign out')}</button>
          </> : <>
            <Link className="nav-signin" to="/login" onClick={() => setMenuOpen(false)}>{t('Sign in')}</Link>
            {location.pathname !== '/signup' && <Link className="button button-small button-primary" to="/signup" onClick={() => setMenuOpen(false)}>{t('Plan a trip')} <span>↗</span></Link>}
          </>}
        </nav>
      </div>
    </header>
  );
}

function ForbiddenPage() {
  const { t } = useLanguage();
  return <main className="centered-page"><div className="forbidden-card"><span className="eyebrow">403 · ACCESS DENIED</span><h1>{t('This path isn’t yours.')}</h1><p>{t('Your account doesn’t have permission to view this page.')}</p><Link className="button button-primary" to="/">{t('Back to discovery')}</Link></div></main>;
}

function Shell() {
  const location = useLocation();
  const { t } = useLanguage();
  return <><Header /><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/login" element={<AuthPage mode="tourist-login" key={location.pathname} />} />
    <Route path="/staff-login" element={<AuthPage mode="staff-login" key={location.pathname} />} />
    <Route path="/signup" element={<AuthPage mode="signup" key={location.pathname} />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/forbidden" element={<ForbiddenPage />} />
    <Route element={<ProtectedRoute roles={['TOURIST']} />}>
      <Route path="/booking" element={<BookingWizard />} />
      <Route path="/bookings" element={<BookingsPage />} />
    </Route>
    <Route element={<ProtectedRoute roles={['TOUR_GUIDE']} />}>
      <Route path="/guide" element={<GuideDashboard />} />
    </Route>
    <Route element={<ProtectedRoute roles={['SUPER_ADMIN']} />}>
      <Route path="/admin" element={<AdminDashboard />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes><footer className="site-footer"><Link to="/" className="brand"><span className="brand-mark">t</span><span>TOUR<span>GO</span></span></Link><span>{t('Made for the magic of Gondar.')}</span><span>© 2025 TOURGO · {t('Travel well, travel local.')}</span></footer></>;
}

export default function App() {
  return <Shell />;
}
