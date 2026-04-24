import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Onboarding } from './pages/Onboarding';
import { Plan } from './pages/Plan';
import { Log } from './pages/Log';
import { Scanner } from './pages/Scanner';
import { Trends } from './pages/Trends';
import { Profile } from './pages/Profile';
import { Diagnostic } from './pages/Diagnostic';

const AppContent = () => {
  const { loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-green-600">Loading...</div>;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<Onboarding />} />
      </Route>

      <Route element={<ProtectedRoute requireProfile={true} />}>
        <Route element={<Layout />}>
          <Route path="/plan" element={<Plan />} />
          <Route path="/log" element={<Log />} />
          <Route path="/scanner" element={<Scanner />} />
          <Route path="/trends" element={<Trends />} />
          <Route path="/diagnostic" element={<Diagnostic />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/" element={<Navigate to="/plan" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <div className="mx-auto w-full max-w-[375px] min-h-screen bg-white shadow-xl relative overflow-hidden">
        <AppContent />
      </div>
    </AuthProvider>
  );
}