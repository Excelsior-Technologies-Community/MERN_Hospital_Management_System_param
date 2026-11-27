import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  DashboardIcon,
  HospitalIcon,
  LabIcon,
  PharmacyIcon,
  LogoutIcon,
  MenuIcon,
  CloseIcon,
  StatusBadge,
} from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { to: '/', label: 'Platform Overview', icon: DashboardIcon, end: true },
    { to: '/hospitals', label: 'Hospital Management', icon: HospitalIcon },
    { to: '/lab-tests', label: 'Master Lab Tests', icon: LabIcon },
    { to: '/medicine-categories', label: 'Master Medicine Categories', icon: PharmacyIcon },
  ];

  const getNavLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all no-underline ${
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
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-lg shadow-sm">
              +
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Super Admin</h1>
              <span className="text-[11px] text-slate-500 font-medium">Hospital Management</span>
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
        <div className="px-3 py-4 flex-1 overflow-y-auto">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2">
            Navigation
          </div>
          <nav className="space-y-1">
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
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: User Info & Sign Out */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 mb-2">
            <StatusBadge status="active" label="SUPER_ADMIN" />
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
              Platform Governance &amp; Multi-Tenant Control
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status="neutral" label="Port 3001" />
            <div className="hidden sm:block text-xs text-slate-500">
              Super Admin Session Active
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
