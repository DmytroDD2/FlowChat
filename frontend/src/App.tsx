import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './store/authContext';
import { ChatProvider } from './store/chatContext';
import { QueryProvider } from './providers/QueryProvider';
import { ToastProvider } from './components/common/Toast';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { Chat } from './pages/Chat';
import { AuthGuard } from './components/auth/AuthGuard';
import { HealthCheck } from './components/common/HealthCheck';

/**
 * Main App component with routing
 */
function App() {
  return (
    <QueryProvider>
      <ToastProvider>
        <AuthProvider>
          <Router>
            <div className="App">
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/health" element={<HealthCheck />} />
                
                {/* Protected routes */}
                <Route
                  path="/chat"
                  element={
                  <AuthGuard requireAuth={true}>
                    <ChatProvider>
                      <Chat />
                    </ChatProvider>
                  </AuthGuard>
                  }
                />
                
                {/* Catch all route */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </Router>
        </AuthProvider>
      </ToastProvider>
    </QueryProvider>
  );
}

export default App;