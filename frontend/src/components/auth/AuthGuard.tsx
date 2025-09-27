import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Loading } from '../common/Loading';

/**
 * AuthGuard component props
 */
interface AuthGuardProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  redirectTo?: string;
}

/**
 * Authentication guard component
 * Handles authentication state and redirects
 */
export const AuthGuard: React.FC<AuthGuardProps> = ({
  children,
  requireAuth = true,
  redirectTo = '/login',
}) => {
  const { authState } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Wait for authentication state to be determined
    if (authState.isLoading) {
      return;
    }

    // If authentication is required but user is not authenticated
    if (requireAuth && !authState.isAuthenticated) {
      navigate(redirectTo, { replace: true });
      return;
    }

    // If authentication is not required but user is authenticated
    if (!requireAuth && authState.isAuthenticated) {
      navigate('/chat', { replace: true });
      return;
    }
  }, [authState.isAuthenticated, authState.isLoading, requireAuth, redirectTo, navigate]);

  // Show loading while determining authentication state
  if (authState.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" />
      </div>
    );
  }

  // If authentication is required but user is not authenticated, don't render children
  if (requireAuth && !authState.isAuthenticated) {
    return null;
  }

  // If authentication is not required but user is authenticated, don't render children
  if (!requireAuth && authState.isAuthenticated) {
    return null;
  }

  return <>{children}</>;
};


/**
 * Public route wrapper component (for login/register pages)
 */
interface PublicRouteProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PublicRoute: React.FC<PublicRouteProps> = ({
  children,
  fallback,
}) => {
  const { authState } = useAuth();

  // Show loading while determining authentication state
  if (authState.isLoading) {
    return (
      fallback || (
        <div className="min-h-screen flex items-center justify-center">
          <Loading size="lg" />
        </div>
      )
    );
  }

  // If authenticated, don't render children (will be redirected by AuthGuard)
  if (authState.isAuthenticated) {
    return null;
  }

  return <>{children}</>;
};
