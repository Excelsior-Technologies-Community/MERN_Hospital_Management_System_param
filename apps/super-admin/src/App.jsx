import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AdminLayout } from './components/AdminLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardLanding from './pages/DashboardLanding.jsx';
import HospitalListPage from './pages/HospitalListPage.jsx';
import MasterLabTestsPage from './pages/MasterLabTestsPage.jsx';
import MasterMedicineCategoriesPage from './pages/MasterMedicineCategoriesPage.jsx';

export default function App() {
  const apiUrl =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location?.hostname
      ? `${window.location.protocol}//${window.location.hostname}:5000/api`
      : 'http://localhost:5000/api');

  return (
    <AuthProvider
      apiUrl={apiUrl}
      expectedRole="SUPER_ADMIN"
      portalName="Super Admin Panel"
    >
      <BrowserRouter>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Super Admin Routes */}
          <Route element={<ProtectedRoute expectedRole="SUPER_ADMIN" />}>
            <Route element={<AdminLayout />}>
              <Route path="/" element={<DashboardLanding />} />
              <Route path="/hospitals" element={<HospitalListPage />} />
              <Route path="/lab-tests" element={<MasterLabTestsPage />} />
              <Route path="/medicine-categories" element={<MasterMedicineCategoriesPage />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
