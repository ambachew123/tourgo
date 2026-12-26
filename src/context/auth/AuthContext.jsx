import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, DEMO_MODE } from '../../services/api';
import { useDemoData } from '../DemoDataContext';

const AuthContext = createContext(null);
const TOKEN_KEY = 'tourgo_token';
const USER_KEY = 'tourgo_user';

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

export function AuthProvider({ children }) {
  const { guides, tourists, upsertTourist } = useDemoData();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('tourgo:unauthorized', onUnauthorized);
    return () => window.removeEventListener('tourgo:unauthorized', onUnauthorized);
  }, []);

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
        else if (/admin/i.test(identity)) role = 'SUPER_ADMIN';
        else throw new Error('Username or password is incorrect. Guide accounts are created by an administrator.');
      } else {
        matchedTourist = tourists.find((tourist) => (credentials.email && tourist.email?.toLowerCase() === credentials.email.toLowerCase())
          || (credentials.phone && tourist.phone === credentials.phone));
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
      return nextUser;
    }

    const result = authResult(await api.post(staff ? '/api/auth/login' : '/api/auth/tourist/login', credentials));
    const nextToken = result?.token || result?.accessToken || result?.access_token;
    if (!nextToken) throw new Error('The sign-in response did not include an access token.');
    const nextUser = result.user || decodeToken(nextToken);
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const signUp = async (details) => {
    if (DEMO_MODE) {
      const nextUser = {
        id: `demo-${Date.now()}`,
        name: details.name,
        email: details.email,
        phone: details.phone,
        role: 'TOURIST',
      };
      const tourist = upsertTourist(nextUser);
      Object.assign(nextUser, tourist);
      const token = saveSession(nextUser);
      setToken(token);
      setUser(nextUser);
      return { token, user: nextUser };
    }

    const result = authResult(await api.post('/api/auth/tourist/signup', details));
    const nextToken = result?.token || result?.accessToken || result?.access_token;
    if (nextToken) {
      const nextUser = result.user || decodeToken(nextToken);
      localStorage.setItem(TOKEN_KEY, nextToken);
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      setToken(nextToken);
      setUser(nextUser);
    }
    return result;
  };

  const signOut = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  const value = useMemo(() => ({ token, user, signIn, signUp, signOut }), [token, user, guides, tourists, upsertTourist]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
