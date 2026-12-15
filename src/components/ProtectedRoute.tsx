import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-8 w-48 rounded bg-slate-200 animate-pulse" />
        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          <div className="h-32 rounded-xl bg-slate-200 animate-pulse" />
          <div className="h-32 rounded-xl bg-slate-200 animate-pulse" />
          <div className="h-32 rounded-xl bg-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (requireAdmin && profile.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
