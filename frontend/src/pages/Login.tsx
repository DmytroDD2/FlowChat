import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '../components/auth/LoginForm';
import { PublicRoute } from '../components/auth/AuthGuard';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/common/Toast';

/**
 * Login page component
 */
export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { authState } = useAuth();
  const authError = authState.error;
  const { error: showError } = useToast();

  // Show auth error when it changes
  useEffect(() => {
    if (authError) {
      showError('Authentication Error', authError);
    }
  }, [authError, showError]);

  /**
   * Handle successful login
   */
  const handleLoginSuccess = () => {
    navigate('/chat');
  };

  /**
   * Handle switch to register
   */
  const handleSwitchToRegister = () => {
    navigate('/register');
  };

  /**
   * Handle forgot password
   */
  const handleForgotPassword = () => {
    navigate('/forgot-password');
  };

  return (
    <PublicRoute>
      <div className="min-h-screen bg-gradient-to-br from-blue-400 via-purple-500 to-purple-600 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div>
              <h2 className="text-center text-3xl font-bold text-gray-900 mb-2">
                Sign in to your account
              </h2>
              <p className="text-center text-sm text-gray-600 mb-6">
                Welcome back! Please sign in to continue.
              </p>
            </div>
          
            <LoginForm
              onSuccess={handleLoginSuccess}
              onSwitchToRegister={handleSwitchToRegister}
              onForgotPassword={handleForgotPassword}
            />
          </div>
        </div>
      </div>
    </PublicRoute>
  );
};
