import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children, apiUrl, expectedRole, portalName }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(`hms_user_${expectedRole}`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem(`hms_token_${expectedRole}`) || null;
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${apiUrl}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.user.role !== expectedRole) {
            logout();
          } else {
            setUser(data.user);
            localStorage.setItem(`hms_user_${expectedRole}`, JSON.stringify(data.user));
          }
        } else {
          logout();
        }
      } catch (err) {
        console.error('Session validation error:', err);
      } finally {
        setLoading(false);
      }
    }
    verifySession();
  }, [token]);

  const login = async (email, password) => {
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      if (data.user.role !== expectedRole) {
        throw new Error(
          `Access Denied: Your account role is "${data.user.role}", which is not permitted on the ${portalName}.`
        );
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem(`hms_token_${expectedRole}`, data.token);
      localStorage.setItem(`hms_user_${expectedRole}`, JSON.stringify(data.user));
      return { success: true };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const logout = async () => {
    if (token) {
      try {
        await fetch(`${apiUrl}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (e) {}
    }
    setToken(null);
    setUser(null);
    localStorage.removeItem(`hms_token_${expectedRole}`);
    localStorage.removeItem(`hms_user_${expectedRole}`);
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      const res = await fetch(`${apiUrl}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.message };
      }
      setUser((prev) => {
        const updated = { ...prev, mustChangePassword: false };
        localStorage.setItem(`hms_user_${expectedRole}`, JSON.stringify(updated));
        return updated;
      });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const setAuthSession = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem(`hms_token_${expectedRole}`, newToken);
    localStorage.setItem(`hms_user_${expectedRole}`, JSON.stringify(newUser));
  };

  const storedToken = typeof window !== 'undefined' ? localStorage.getItem(`hms_token_${expectedRole}`) : null;
  const storedUser = typeof window !== 'undefined' ? (() => {
    try {
      const s = localStorage.getItem(`hms_user_${expectedRole}`);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  })() : null;

  const effectiveToken = token || storedToken;
  const effectiveUser = user || storedUser;
  const isAuthed = Boolean(effectiveToken && effectiveUser && effectiveUser.role === expectedRole);

  return (
    <AuthContext.Provider
      value={{
        user: effectiveUser,
        token: effectiveToken,
        apiUrl,
        loading,
        error,
        login,
        logout,
        setAuthSession,
        changePassword,
        isAuthenticated: isAuthed,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

