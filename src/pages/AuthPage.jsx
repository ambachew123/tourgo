import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { DEMO_ADMIN_PASSWORD, DEMO_ADMIN_USERNAME, useAuth } from '../context/auth/AuthContext';
import { Notice, SubmitButton } from '../components/UI';
import { DEMO_MODE } from '../services/api';
import { normalizeRole } from '../types';
import { useLanguage } from '../context/LanguageContext';

function homeForRole(user) {
  const role = normalizeRole(user);
  if (role === 'TOUR_GUIDE') return '/guide';
  if (role === 'SUPER_ADMIN') return '/admin';
  return '/bookings';
}

function allowedDestination(user, requestedPath) {
  const role = normalizeRole(user);
  if (role === 'TOUR_GUIDE' && requestedPath?.startsWith('/guide')) return requestedPath;
  if (role === 'SUPER_ADMIN' && requestedPath?.startsWith('/admin')) return requestedPath;
  if (role === 'TOURIST' && ['/booking', '/bookings'].some((path) => requestedPath?.startsWith(path))) return requestedPath;
  return homeForRole(user);
}

export default function AuthPage({ mode }) {
  const { t } = useLanguage();
  const isSignup = mode === 'signup';
  const isStaff = mode === 'staff-login';
  const [fields, setFields] = useState({ name: '', identifier: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { signIn, signUp, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const set = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const identifier = fields.identifier.trim();
    const identifierIsEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    const backendSignupPasswordIsStrong = !isSignup || DEMO_MODE || (
      fields.password.length >= 12
      && /[a-z]/.test(fields.password)
      && /[A-Z]/.test(fields.password)
      && /\d/.test(fields.password)
      && /[^A-Za-z0-9]/.test(fields.password)
    );
    if (fields.password.length < 8 || !backendSignupPasswordIsStrong) {
      setError(t(isSignup && !DEMO_MODE ? 'Use at least 12 characters with uppercase, lowercase, a number, and a symbol.' : 'Use a password with at least 8 characters.'));
      return;
    }
    if (isSignup && !fields.name.trim()) { setError(t('Add your name to get started.')); return; }
    if (!identifier) { setError(t(isStaff ? 'Enter your username or email.' : 'Enter your email or phone number.')); return; }
    if (isSignup && !identifierIsEmail) {
      setError(t('Enter a valid email address to create an account.'));
      return;
    }
    if (!isStaff && !identifierIsEmail && !/^\+?[\d\s().-]{7,18}$/.test(identifier)) {
      setError(t('Enter a valid email address or phone number.'));
      return;
    }
    if (!isStaff && !isSignup && !DEMO_MODE && !identifierIsEmail) {
      setError(t('Enter a valid email address to sign in.'));
      return;
    }
    setBusy(true);
    try {
      if (isSignup) {
        const credentials = {
          email: identifier,
          password: fields.password,
        };
        await signUp({
          name: fields.name.trim(),
          ...credentials,
          ...(fields.phone.trim() ? { phone: fields.phone.trim() } : {}),
        });
        signOut();
        navigate('/login', { replace: true, state: { message: 'Account created. Sign in to open your dashboard.' } });
      } else {
        const payload = isStaff
          ? { usernameOrEmail: identifier, password: fields.password }
          : DEMO_MODE && !identifierIsEmail
            ? { phone: identifier, password: fields.password }
            : { email: identifier, password: fields.password };
        const user = await signIn(payload, isStaff);
        navigate(allowedDestination(user, location.state?.from?.pathname), { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message || t('We couldn’t complete that request. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return <main className="auth-layout"><div className={`auth-image ${isSignup ? 'signup-auth-image' : ''}`} aria-label={isSignup ? 'Entrance to the University of Gondar' : undefined}><div className="auth-image-shade" /><div className="auth-image-copy"><span className="eyebrow">{t('THE ROYAL CITY AWAITS')}</span><h2>{t('Come for the')}<br />{t('castles. Stay for')}<br /><em>{t('the stories.')}</em></h2><span>{t('GONDAR · AMHARA REGION')}</span></div></div>
    <div className="auth-form-wrap"><div className="auth-form-inner">
      <span className="eyebrow">{t(isStaff ? 'TEAM & LOCAL EXPERTS' : 'YOUR NEXT ADVENTURE STARTS HERE')}</span>
      <h1>{t(isSignup ? 'Let’s get you there.' : isStaff ? 'Welcome back.' : 'Good to have you.')}</h1>
      <p className="auth-intro">{t(isSignup ? 'Create your account and start planning a trip that feels like you.' : isStaff ? 'Sign in to manage your assignments and trips.' : 'Sign in to pick up where your Gondar story left off.')}</p>
      {DEMO_MODE && <Notice kind="info">{isStaff
        ? <>{t('Demo staff login')}: <code>{DEMO_ADMIN_USERNAME}</code> / <code>{DEMO_ADMIN_PASSWORD}</code><br />{t('Sign in as Admin to create guide accounts.')}</>
        : t('Demo mode: your account is stored in this browser only; no backend is connected.')}</Notice>}
      {location.state?.message && <Notice kind="success">{t(location.state.message)}</Notice>}
      {location.state?.sessionError && <Notice>{location.state.sessionError}</Notice>}
      <form onSubmit={submit} className="auth-form">
        {isSignup && <label>{t('Your name')}<input autoComplete="name" value={fields.name} onChange={set('name')} placeholder={t('e.g. Hana Tadesse')} /></label>}
        <label>{t(isStaff ? 'Username or email' : isSignup || !DEMO_MODE ? 'Email address' : 'Email or phone')}<input autoComplete={isStaff ? 'username' : 'email'} value={fields.identifier} onChange={set('identifier')} placeholder={t(isStaff ? 'Your username or email' : 'you@example.com')} /></label>
        {isSignup && <label>{t('Phone')} <span className="optional">({t('optional')})</span><input autoComplete="tel" value={fields.phone} onChange={set('phone')} placeholder="+251 ..." /></label>}
        <label>{t('Password')}<input autoComplete={isSignup ? 'new-password' : 'current-password'} type="password" value={fields.password} onChange={set('password')} placeholder={t(isSignup && !DEMO_MODE ? '12+ characters, mixed case, number, symbol' : 'At least 8 characters')} /></label>
        {!isSignup && !isStaff && <Link className="forgot-password-link" to="/forgot-password">{t('Forgot Password?')}</Link>}
        <Notice>{error}</Notice>
        <SubmitButton busy={busy} className="button button-primary button-full">{t(isSignup ? 'Create my account' : 'Sign in')} <span>↗</span></SubmitButton>
      </form>
      {!isStaff && <p className="auth-switch">{t(isSignup ? 'Already have an account?' : 'New to TOURGO?')} <Link to={isSignup ? '/login' : '/signup'}>{t(isSignup ? 'Sign in' : 'Create an account')}</Link></p>}
      {!isStaff && <Link to="/staff-login" className="staff-link">{t('Are you a guide or team member?')} <span>{t('Staff sign in')} ↗</span></Link>}
      {isStaff && <Link to="/login" className="staff-link">{t('Looking to book a trip?')} <span>{t('Tourist sign in')} ↗</span></Link>}
    </div></div>
  </main>;
}
