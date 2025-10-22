import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Profile } from './pages/Profile';

type Page = 'login' | 'register' | 'dashboard' | 'profile';

function AppContent() {
  const [currentPage, setCurrentPage] = useState<Page>('login');
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    if (currentPage === 'register') {
      return <Register onNavigateToLogin={() => setCurrentPage('login')} />;
    }
    return <Login onNavigateToRegister={() => setCurrentPage('register')} />;
  }

  if (currentPage === 'profile') {
    return <Profile onBack={() => setCurrentPage('dashboard')} />;
  }

  return <Dashboard onNavigateToProfile={() => setCurrentPage('profile')} />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
