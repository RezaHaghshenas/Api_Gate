import React, { useEffect, useState } from 'react';
import { apiFetch } from './api';
import LoginView from './components/LoginView';
import CustomerPanel from './components/CustomerPanel';
import AdminPanel from './components/AdminPanel';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('apigate_token');
    if (!token) {
      setChecking(false);
      return;
    }
    apiFetch('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('apigate_token'))
      .finally(() => setChecking(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('apigate_token');
    setUser(null);
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        در حال بارگذاری...
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={setUser} />;
  }

  if (user.role === 'admin') {
    return <AdminPanel user={user} onLogout={handleLogout} />;
  }

  return <CustomerPanel user={user} onUserUpdate={setUser} onLogout={handleLogout} />;
}
