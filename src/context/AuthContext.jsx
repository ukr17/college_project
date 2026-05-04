import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('quickmaidUser');
    return saved ? JSON.parse(saved) : null;
  });
  const [booting, setBooting] = useState(Boolean(localStorage.getItem('quickmaidToken')));

  useEffect(() => {
    if (!localStorage.getItem('quickmaidToken')) return;

    api('/me')
      .then((data) => {
        setUser(data.user);
        localStorage.setItem('quickmaidUser', JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem('quickmaidToken');
        localStorage.removeItem('quickmaidUser');
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, []);

  function login({ token, user: nextUser }) {
    localStorage.setItem('quickmaidToken', token);
    localStorage.setItem('quickmaidUser', JSON.stringify(nextUser));
    setUser(nextUser);
  }

  function logout() {
    localStorage.removeItem('quickmaidToken');
    localStorage.removeItem('quickmaidUser');
    setUser(null);
  }

  const value = useMemo(() => ({ user, booting, login, logout }), [user, booting]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
