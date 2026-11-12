import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getStoredToken } from '../services/api';

interface ProtectedRouteProps {
  children: React.ReactElement;
}

/**
 * Route guard that ensures the user is authenticated before viewing protected pages.
 * If no valid token exists, redirects to /login with the intended return destination.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const token = getStoredToken();
  const location = useLocation();

  if (!token) {
    const redirectUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectUrl}`} replace />;
  }

  return children;
};

export default ProtectedRoute;

