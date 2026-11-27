import React from 'react';
import { StatusBadge } from './StatusBadge.jsx';
import { LightButton } from './LightButton.jsx';

export function AuthNavbar({ title, user, onLogout }) {
  return (
    <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between font-sans shadow-sm">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white font-bold text-base shadow-sm">
          +
        </div>
        <div>
          <h2 className="m-0 text-base font-semibold text-slate-900 leading-tight">
            {title}
          </h2>
          <span className="text-xs text-slate-500">Hospital Management System</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {user?.hospitalId && (
          <StatusBadge status="neutral" label={`Hospital Tenant #${user.hospitalId}`} />
        )}
        <StatusBadge status="active" label={user?.role || 'AUTHENTICATED'} />

        <div className="text-right hidden sm:block">
          <div className="text-sm font-semibold text-slate-900 leading-tight">
            {user?.firstName} {user?.lastName}
          </div>
          <div className="text-xs text-slate-500">{user?.email}</div>
        </div>

        <LightButton variant="secondary" onClick={onLogout} className="text-xs sm:text-sm">
          Sign Out
        </LightButton>
      </div>
    </header>
  );
}
