import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, DEMO_MODE } from '../../services/api';
import { useDemoData } from '../DemoDataContext';
import { isUserRole, normalizeRole } from '../../types';

const AuthContext = createContext(null);
const TOKEN_KEY = 'tourgo_token';
const USER_KEY = 'tourgo_user';
export const DEMO_ADMIN_USERNAME = String(import.meta.env.VITE_DEMO_ADMIN_USERNAME || 'admin').trim().toLowerCase();
export const DEMO_ADMIN_PASSWORD = String(import.meta.env.VITE_DEMO_ADMIN_PASSWORD || 'TourGo-Demo-Admin!');

function decodeToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(payload));
  } catch {
    return {};
  }
}

function authResult(result) {
  return result?.data && typeof result.data === 'object' ? result.data : result;
}

function saveSession(user) {
  const token = `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return token;
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const { guides, tourists, upsertTourist } = useDemoData();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => DEMO_MODE ? readStoredUser() : null);
  const [authReady, setAuthReady] = useState(() => DEMO_MODE || !localStorage.getItem(TOKEN_KEY));
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
      setAuthError('');
    };
    window.addEventListener('tourgo:unauthorized', onUnauthorized);
    return () => window.removeEventListener('tourgo:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    if (DEMO_MODE) return;
    if (!token || user) {
      setAuthReady(true);
      return;
    }

    let active = true;
    setAuthReady(false);
    setAuthError('');
    api.get('/api/auth/me')
      .then((response) => {
        const result = authResult(response);
        const restoredUser = result?.user || result;
        if (!restoredUser || !isUserRole(normalizeRole(restoredUser))) {
          throw new Error('The server returned an invalid user session.');
        }
        if (!active) return;
        localStorage.setItem(USER_KEY, JSON.stringify(restoredUser));
        setUser(restoredUser);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          setToken(null);
          setUser(null);
          return;
        }
        setUser(null);
        setAuthError(requestError.message || 'Could not restore your session.');
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => { active = false; };
  }, [token, user]);

  const signIn = async (credentials, staff = false) => {
    if (DEMO_MODE) {
      const identity = credentials.usernameOrEmail || credentials.email || credentials.phone || '';
      let matchedGuide;
      let matchedTourist;
      let role = 'TOURIST';
      if (staff) {
        matchedGuide = guides.find((guide) => guide.username?.toLowerCase() === identity.trim().toLowerCase()
          && guide.password === credentials.password);
        if (matchedGuide) role = 'TOUR_GUIDE';
        else if (DEMO_ADMIN_USERNAME && DEMO_ADMIN_PASSWORD
          && identity.trim().toLowerCase() === DEMO_ADMIN_USERNAME
          && credentials.password === DEMO_ADMIN_PASSWORD) role = 'SUPER_ADMIN';
        else throw new Error('Username or password is incorrect. Guide accounts are created by an administrator.');
      } else {
        matchedTourist = tourists.find((tourist) => (credentials.email && tourist.email?.toLowerCase() === credentials.email.toLowerCase())
          || (credentials.phone && tourist.phone === credentials.phone));
        if (!matchedTourist || matchedTourist.password !== credentials.password) throw new Error('Email or password is incorrect. Create an account before signing in.');
      }
      const nextUser = {
        id: matchedGuide?.id || matchedTourist?.id || `demo-${Date.now()}`,
        name: staff ? (role === 'SUPER_ADMIN' ? 'TOURGO Admin' : matchedGuide.name) : (matchedTourist?.name || identity),
        email: matchedGuide?.email || matchedTourist?.email || credentials.email || undefined,
        phone: matchedGuide?.phone || matchedTourist?.phone || credentials.phone || undefined,
        role,
      };
      if (!staff) Object.assign(nextUser, upsertTourist(nextUser));
      const nextToken = saveSession(nextUser);
      setToken(nextToken);
      setUser(nextUser);
      setAuthError('');
      setAuthReady(true);
      return nextUser;
    }

    const result = authResult(await api.post(staff ? '/api/auth/login' : '/api/auth/tourist/login', credentials));
    const nextToken = result?.token || result?.accessToken || result?.access_token;
    if (!nextToken) throw new Error('The sign-in response did not include an access token.');
    const nextUser = result.user || decodeToken(nextToken);
    const role = normalizeRole(nextUser);
    const allowedRoles = staff ? ['TOUR_GUIDE', 'SUPER_ADMIN'] : ['TOURIST'];
    if (!allowedRoles.includes(role)) throw new Error('Your account does not have permission to use this sign-in page.');
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setAuthError('');
    setAuthReady(true);
    return nextUser;
  };

  const signUp = async (details) => {
    const touristDetails = {
      name: details.name,
      email: details.email,
      phone: details.phone,
      password: details.password,
    };
    if (DEMO_MODE) {
      const nextUser = {
        id: `demo-${Date.now()}`,
        name: touristDetails.name,
        email: touristDetails.email,
        phone: touristDetails.phone,
        role: 'TOURIST',
        password: touristDetails.password,
      };
      const duplicate = tourists.some((tourist) => (touristDetails.email && tourist.email?.toLowerCase() === touristDetails.email.toLowerCase())
        || (touristDetails.phone && tourist.phone === touristDetails.phone));
      if (duplicate) throw new Error('An account with that email or phone already exists. Please sign in instead.');
      const tourist = upsertTourist(nextUser);
      const { password, ...profile } = tourist;
      return { user: profile };
    }

    const result = authResult(await api.post('/api/auth/tourist/signup', touristDetails));
    return result;
  };

  const signOut = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setAuthError('');
    setAuthReady(true);
  };

  const value = useMemo(() => ({
    token,
    user,
    authReady,
    authError,
    signIn,
    signUp,
    signOut,
  }), [token, user, authReady, authError, guides, tourists, upsertTourist]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
