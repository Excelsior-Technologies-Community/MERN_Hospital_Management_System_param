import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
export function ProtectedRoute({
  expectedRole
}) {
  const {
    user,
    token,
    isAuthenticated,
    loading
  } = useAuth();
  const storedUser = typeof window !== 'undefined' ? (() => {
    try {
      const s = localStorage.getItem(`hms_user_${expectedRole}`);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  })() : null;
  const storedToken = typeof window !== 'undefined' ? localStorage.getItem(`hms_token_${expectedRole}`) : null;
  const currentUser = user || storedUser;
  const currentToken = token || storedToken;
  const isAuthed = isAuthenticated || Boolean(currentToken && currentUser && currentUser.role === expectedRole);
  if (loading && !isAuthed) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 font-sans text-slate-500 text-sm">
        Verifying hospital admin authorization...
      </div>;
  }
  if (!isAuthed || expectedRole && currentUser?.role !== expectedRole) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}