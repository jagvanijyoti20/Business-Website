import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem('shopsphere_token');
    if (!token) { setUser(null); setLoading(false); return; }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('shopsphere_token');
      setUser(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchMe(); }, [fetchMe]);

  const requestOtp = async (payload) => {
    const { data } = await api.post('/auth/request-otp', payload);
    return data;
  };

  const verifyOtp = async (payload) => {
    const { data } = await api.post('/auth/verify-login-otp', payload);
    localStorage.setItem('shopsphere_token', data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => { localStorage.removeItem('shopsphere_token'); setUser(null); };

  return (
    <AuthContext.Provider value={{
      user, loading, isAuthenticated: Boolean(user), isAdmin: user?.role === 'admin',
      requestOtp, verifyOtp, logout, refreshUser: fetchMe,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }
