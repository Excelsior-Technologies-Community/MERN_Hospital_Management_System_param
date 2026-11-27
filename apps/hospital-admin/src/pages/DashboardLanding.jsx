import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppCard, StatusBadge, LightButton, ChangePasswordCard } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createDepartmentApiService } from '../api/departmentApi.js';
import { createDoctorApiService } from '../api/doctorApi.js';
import { createStaffApiService } from '../api/staffApi.js';
import { createPatientApiService } from '../api/patientApi.js';
import { createAppointmentApiService } from '../api/appointmentApi.js';
export default function DashboardLanding() {
  const {
    user,
    apiUrl,
    token,
    changePassword
  } = useAuth();
  const navigate = useNavigate();
  const [deptStats, setDeptStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });
  const [docStats, setDocStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });
  const [staffStats, setStaffStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });
  const [patientStats, setPatientStats] = useState({
    total: 0
  });
  const [appStats, setAppStats] = useState({
    total: 0
  });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    async function loadStats() {
      try {
        const deptApi = createDepartmentApiService(apiUrl, token);
        const docApi = createDoctorApiService(apiUrl, token);
        const staffApi = createStaffApiService(apiUrl, token);
        const patientApi = createPatientApiService(apiUrl, token);
        const appApi = createAppointmentApiService(apiUrl, token);
        const [deptRes, docRes, staffRes, patientRes, appRes] = await Promise.all([deptApi.getHospitalDepartments({
          limit: 100
        }), docApi.getDoctors({
          limit: 100
        }), staffApi.getStaff({
          limit: 100
        }), patientApi.getPatients({
          limit: 100
        }), appApi.getAppointments({
          limit: 100
        })]);
        const depts = deptRes.data.departments || [];
        setDeptStats({
          total: deptRes.data.pagination?.total || depts.length,
          active: depts.filter(d => d.is_active).length,
          inactive: depts.filter(d => !d.is_active).length
        });
        const docs = docRes.data.doctors || [];
        setDocStats({
          total: docRes.data.pagination?.total || docs.length,
          active: docs.filter(d => d.account_status === 'ACTIVE').length,
          inactive: docs.filter(d => d.account_status !== 'ACTIVE').length
        });
        const staffMembers = staffRes.data.staff || [];
        setStaffStats({
          total: staffRes.data.pagination?.total || staffMembers.length,
          active: staffMembers.filter(s => s.account_status === 'ACTIVE').length,
          inactive: staffMembers.filter(s => s.account_status !== 'ACTIVE').length
        });
        const patients = patientRes.data.patients || [];
        setPatientStats({
          total: patientRes.data.pagination?.total || patients.length
        });
        const apps = appRes.data.appointments || [];
        setAppStats({
          total: appRes.data.pagination?.total || apps.length
        });
      } catch (err) {
        console.error('Error fetching dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [apiUrl, token]);
  return <div className="flex flex-col gap-6">
      {/* Overview Card */}
      <AppCard title="Hospital Admin Portal – Operations Overview" subtitle="Tenant-Scoped Clinical Administration, Department & Doctor Management">
        <div className="flex gap-2 mb-5 flex-wrap">
          <StatusBadge status="active" label="Role: HOSPITAL_ADMIN" />
          <StatusBadge status="info" label={`Hospital Tenant #${user?.hospitalId}`} />
          <StatusBadge status="neutral" label="Port 3002" />
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4 mb-5">
          {/* Assigned Departments */}
          <div className="p-[18px] bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs text-slate-500 font-medium">Hospital Departments</div>
            <div className="text-3xl font-bold text-slate-900 mt-1">
              {loading ? '...' : deptStats.total}
            </div>
            <div className="text-xs text-primary mt-1">
              {deptStats.active} Active clinical units
            </div>
          </div>

          {/* Registered Doctors */}
          <div className="p-[18px] bg-green-50 rounded-lg border border-green-200">
            <div className="text-xs text-green-800 font-medium">Registered Doctors</div>
            <div className="text-3xl font-bold text-green-700 mt-1">
              {loading ? '...' : docStats.total}
            </div>
            <div className="text-xs text-green-800 mt-1">
              {docStats.active} Active clinical practitioners
            </div>
          </div>

          {/* Operational Staff */}
          <div className="p-[18px] bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-xs text-accent font-medium">Hospital Staff</div>
            <div className="text-3xl font-bold text-blue-700 mt-1">
              {loading ? '...' : staffStats.total}
            </div>
            <div className="text-xs text-accent mt-1">
              {staffStats.active} Active operational staff
            </div>
          </div>

          {/* Registered Patients */}
          <div className="p-[18px] bg-purple-50 rounded-lg border border-purple-200">
            <div className="text-xs text-purple-700 font-medium">Registered Patients</div>
            <div className="text-3xl font-bold text-purple-800 mt-1">
              {loading ? '...' : patientStats.total}
            </div>
            <div className="text-xs text-purple-700 mt-1">
              Allocated hospital UHIDs
            </div>
          </div>

          {/* Inactive Accounts */}
          <div className="p-[18px] bg-red-50 rounded-lg border border-red-200">
            <div className="text-xs text-red-800 font-medium">Inactive Accounts</div>
            <div className="text-3xl font-bold text-red-600 mt-1">
              {loading ? '...' : deptStats.inactive + docStats.inactive + staffStats.inactive}
            </div>
            <div className="text-xs text-red-800 mt-1">
              Suspended units / accounts
            </div>
          </div>
        </div>

        {/* Navigation Quick Action Cards */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
          <div className="bg-slate-100 p-4 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Department Management
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Assign clinical wings from the Global Master and manage department availability.
              </div>
            </div>
            <div>
              <LightButton variant="primary" onClick={() => navigate('/departments')}>
                Manage Departments →
              </LightButton>
            </div>
          </div>

          <div className="bg-slate-100 p-4 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Doctor Management
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Provision doctor accounts, configure department affiliations, and view doctor roster.
              </div>
            </div>
            <div>
              <LightButton variant="primary" onClick={() => navigate('/doctors')}>
                Manage Doctors →
              </LightButton>
            </div>
          </div>

          <div className="bg-slate-100 p-4 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Staff Management
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Provision nursing, pharmacy, lab, and front desk operational accounts.
              </div>
            </div>
            <div>
              <LightButton variant="primary" onClick={() => navigate('/staff')}>
                Manage Staff →
              </LightButton>
            </div>
          </div>

          <div className="bg-slate-100 p-4 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Patient Management
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Register new patients, allocate hospital UHIDs, and maintain longitudinal medical records.
              </div>
            </div>
            <div>
              <LightButton variant="primary" onClick={() => navigate('/patients')}>
                Manage Patients →
              </LightButton>
            </div>
          </div>

          <div className="bg-slate-100 p-4 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Appointment Directory ({loading ? '...' : appStats.total})
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                View all hospital outpatient bookings, doctor consultation slots, and OPD status.
              </div>
            </div>
            <div>
              <LightButton variant="primary" onClick={() => navigate('/appointments')}>
                View Appointments →
              </LightButton>
            </div>
          </div>
        </div>
      </AppCard>

      {/* Account Security Card */}
      <ChangePasswordCard mustChange={user?.mustChangePassword} onChangePassword={changePassword} />
    </div>;
}