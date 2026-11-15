import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getStoredToken, isAdminUser } from '../services/api';

interface ProtectedRouteProps {
  children: React.ReactElement;
  requireAdmin?: boolean;
}

/**
 * Route guard that ensures the user is authenticated before viewing protected pages.
 * If no valid token exists, redirects to /login with the intended return destination.
 * When requireAdmin is true, non-admin users are redirected to the home page.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireAdmin = false }) => {
  const token = getStoredToken();
  const location = useLocation();

  if (!token) {
    const redirectUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectUrl}`} replace />;
  }

  if (requireAdmin && !isAdminUser()) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;

