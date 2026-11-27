import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { HospitalAdminLayout } from './components/HospitalAdminLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardLanding from './pages/DashboardLanding.jsx';
import DepartmentListPage from './pages/DepartmentListPage.jsx';
import DoctorListPage from './pages/DoctorListPage.jsx';
import StaffListPage from './pages/StaffListPage.jsx';
import PatientListPage from './pages/PatientListPage.jsx';
import AppointmentListPage from './pages/AppointmentListPage.jsx';
import HospitalLabTestsPage from './pages/HospitalLabTestsPage.jsx';
import HospitalPharmacyPage from './pages/HospitalPharmacyPage.jsx';
import HospitalAdmissionsPage from './pages/HospitalAdmissionsPage.jsx';
import WardBedManagementPage from './pages/WardBedManagementPage.jsx';
import EmailNotificationsPage from './pages/EmailNotificationsPage.jsx';
import ConsultationBillingPage from './pages/ConsultationBillingPage.jsx';

export default function App() {
  const apiUrl =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location?.hostname
      ? `${window.location.protocol}//${window.location.hostname}:5000/api`
      : 'http://localhost:5000/api');

  return (
    <AuthProvider
      apiUrl={apiUrl}
      expectedRole="HOSPITAL_ADMIN"
      portalName="Hospital Admin Panel"
    >
      <BrowserRouter>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Hospital Admin Routes */}
          <Route element={<ProtectedRoute expectedRole="HOSPITAL_ADMIN" />}>
            <Route element={<HospitalAdminLayout />}>
              <Route path="/" element={<DashboardLanding />} />
              <Route path="/departments" element={<DepartmentListPage />} />
              <Route path="/doctors" element={<DoctorListPage />} />
              <Route path="/staff" element={<StaffListPage />} />
              <Route path="/patients" element={<PatientListPage />} />
              <Route path="/appointments" element={<AppointmentListPage />} />
              <Route path="/billing" element={<ConsultationBillingPage />} />
              <Route path="/lab-tests" element={<HospitalLabTestsPage />} />
              <Route path="/pharmacy" element={<HospitalPharmacyPage />} />
              <Route path="/wards-beds" element={<WardBedManagementPage />} />
              <Route path="/admissions" element={<HospitalAdmissionsPage />} />
              <Route path="/email-logs" element={<EmailNotificationsPage />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
