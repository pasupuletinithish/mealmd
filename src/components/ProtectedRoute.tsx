import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute: React.FC<{ requireProfile?: boolean }> = ({ requireProfile = false }) => {
  const { user, hasProfile } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireProfile && !hasProfile) {
    return <Navigate to="/onboarding" replace />;
  }

  // If user has a profile but tries to access onboarding, send them to plan
  if (!requireProfile && hasProfile && location.pathname === '/onboarding') {
    return <Navigate to="/plan" replace />;
  }

  return <Outlet />;
};
