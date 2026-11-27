import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  DashboardIcon,
  DepartmentIcon,
  DoctorIcon,
  StaffIcon,
  PatientIcon,
  CalendarIcon,
  BillingIcon,
  LabIcon,
  PillIcon,
  BedIcon,
  AdmissionIcon,
  EmailIcon,
  LogoutIcon,
  MenuIcon,
  CloseIcon,
  StatusBadge,
} from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';

export function HospitalAdminLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { to: '/', label: 'Hospital Overview', icon: DashboardIcon, end: true },
    { to: '/departments', label: 'Department Management', icon: DepartmentIcon },
    { to: '/doctors', label: 'Doctor Management', icon: DoctorIcon },
    { to: '/staff', label: 'Staff Management', icon: StaffIcon },
    { to: '/patients', label: 'Patient Management', icon: PatientIcon },
    { to: '/appointments', label: 'Appointments', icon: CalendarIcon },
    { to: '/billing', label: 'Consultation Billing', icon: BillingIcon },
    { to: '/lab-tests', label: 'Lab Tests', icon: LabIcon },
    { to: '/pharmacy', label: 'Pharmacy & Stock', icon: PillIcon },
    { to: '/wards-beds', label: 'Wards & Beds', icon: BedIcon },
    { to: '/admissions', label: 'Inpatient Admissions', icon: AdmissionIcon },
    { to: '/email-logs', label: 'Email Delivery Logs', icon: EmailIcon },
  ];

  const getNavLinkClass = ({ isActive }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all no-underline ${
      isActive
        ? 'bg-sky-50 text-primary font-semibold shadow-xs'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  // Close mobile drawer on route change
  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);
  
  return (
    <div className="min-h-screen bg-slate-50 font-sans flex">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Vertical Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white font-bold text-base shadow-xs">
              +
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 leading-tight">Hospital Admin</h1>
              <span className="text-[10px] text-slate-500 font-medium">Hospital Management</span>
            </div>
          </div>
          <button
            type="button"
            className="md:hidden text-slate-400 hover:text-slate-600 p-1"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Sidebar Nav Links */}
        <div className="px-2.5 py-3 flex-1 overflow-y-auto">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 mb-1.5">
            Operations Menu
          </div>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={getNavLinkClass}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: User Info & Sign Out */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {user?.hospitalId && (
              <StatusBadge status="neutral" label={`Tenant #${user.hospitalId}`} />
            )}
            <StatusBadge status="active" label="ADMIN" />
          </div>
          <div className="text-xs font-semibold text-slate-900 truncate">
            {user?.firstName} {user?.lastName}
          </div>
          <div className="text-[11px] text-slate-500 truncate mb-3">{user?.email}</div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors shadow-2xs"
          >
            <LogoutIcon className="w-4 h-4 text-slate-500" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 md:pl-64 flex flex-col min-h-screen">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 h-16 px-4 sm:px-8 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="md:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-lg border border-slate-200"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
            <div className="hidden sm:block text-xs font-medium text-slate-500">
              Hospital Operations, Departments &amp; Clinical Administration
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status="neutral" label="Port 3002" />
            <div className="hidden sm:block text-xs text-slate-500">
              {user?.hospitalName || 'Hospital Admin Session'}
            </div>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
