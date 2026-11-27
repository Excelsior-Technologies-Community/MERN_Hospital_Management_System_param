import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppCard, StatusBadge, LightButton, ChangePasswordCard } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createHospitalApiService } from '../api/hospitalApi.js';

export default function DashboardLanding() {
  const { user, apiUrl, token, changePassword } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const api = createHospitalApiService(apiUrl, token);
        const res = await api.getHospitals({ limit: 100 });
        const list = res.data.hospitals || [];
        setStats({
          total: res.data.pagination?.total || list.length,
          active: list.filter((h) => h.status === 'ACTIVE').length,
          inactive: list.filter((h) => h.status === 'INACTIVE' || h.status === 'SUSPENDED').length,
        });
      } catch (err) {
        console.error('Error fetching dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [apiUrl, token]);

  return (
    <div className="flex flex-col gap-6">
      {/* Platform Governance Summary */}
      <AppCard
        title="Super Admin Portal – Governance Overview"
        subtitle="Global Platform Governance & Multi-Tenant Hospital Administration"
      >
        <div className="flex gap-2 mb-5 flex-wrap">
          <StatusBadge status="active" label="Role: SUPER_ADMIN" />
          <StatusBadge status="info" label="Multi-Tenant Isolation" />
          <StatusBadge status="neutral" label="Port 3001" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          {/* Card: Total Hospitals */}
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs text-slate-500 font-medium">Registered Hospitals</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {loading ? '...' : stats.total}
            </div>
            <div className="text-xs text-primary mt-1">
              Multi-tenant isolated entities
            </div>
          </div>

          {/* Card: Active Hospitals */}
          <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
            <div className="text-xs text-emerald-800 font-medium">Active Hospitals</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {loading ? '...' : stats.active}
            </div>
            <div className="text-xs text-emerald-800 mt-1">Operational tenants</div>
          </div>

          {/* Card: Inactive / Suspended */}
          <div className="p-4 bg-rose-50 rounded-lg border border-rose-200">
            <div className="text-xs text-rose-800 font-medium">Inactive / Suspended</div>
            <div className="text-2xl font-bold text-rose-600 mt-1">
              {loading ? '...' : stats.inactive}
            </div>
            <div className="text-xs text-rose-800 mt-1">Restricted operations</div>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 bg-slate-100 p-4 rounded-lg">
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Hospital Management Module
            </div>
            <div className="text-xs text-slate-500">
              Register new hospitals, manage profiles, activate/deactivate, and provision Hospital Admin accounts.
            </div>
          </div>
          <LightButton variant="primary" onClick={() => navigate('/hospitals')}>
            Open Hospital Management →
          </LightButton>
        </div>
      </AppCard>

      {/* Account Security / Change Password */}
      <ChangePasswordCard
        mustChange={user?.mustChangePassword}
        onChangePassword={changePassword}
      />
    </div>
  );
}
