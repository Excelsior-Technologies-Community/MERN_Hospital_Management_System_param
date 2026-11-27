import React, { useState, useEffect } from 'react';
import {
  AppCard,
  StatusBadge,
  LightButton,
  ChangePasswordCard,
  QueueIcon,
  BedIcon,
  BillingIcon,
  ProfileIcon,
  LogoutIcon,
  MenuIcon,
  CloseIcon,
  StethoscopeIcon,
} from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createAppointmentApiService } from '../api/appointmentApi.js';
import { createConsultationApiService } from '../api/consultationApi.js';
import { createIPDRoundApiService } from '../api/ipdRoundApi.js';
import { createBillingApiService } from '../api/billingApi.js';
import RejectAppointmentModal from '../components/RejectAppointmentModal.jsx';
import DoctorAppointmentDetailsModal from '../components/DoctorAppointmentDetailsModal.jsx';
import DoctorConsultationModal from '../components/DoctorConsultationModal.jsx';
import ConsultationHistoryModal from '../components/ConsultationHistoryModal.jsx';
import DoctorAdmitPatientModal from '../components/DoctorAdmitPatientModal.jsx';
import AddIPDRoundModal from '../components/AddIPDRoundModal.jsx';
import IPDRoundsHistoryModal from '../components/IPDRoundsHistoryModal.jsx';
import EditIPDRoundModal from '../components/EditIPDRoundModal.jsx';
export default function DashboardLanding() {
  const {
    user,
    apiUrl,
    token,
    logout,
    changePassword
  } = useAuth();

  // Top Workspace Tabs: 'OPD' or 'IPD'
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('OPD');
  const [mobileOpen, setMobileOpen] = useState(false);

  // OPD State
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // OPD Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  // OPD Modals
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [consultationTarget, setConsultationTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [admitTarget, setAdmitTarget] = useState(null);

  // IPD State
  const [ipdAdmissions, setIpdAdmissions] = useState([]);
  const [loadingIPD, setLoadingIPD] = useState(false);
  const [ipdSearch, setIpdSearch] = useState('');
  const [ipdStatusFilter, setIpdStatusFilter] = useState('ADMITTED');
  const [ipdMyPatientsOnly, setIpdMyPatientsOnly] = useState(false);
  const [ipdPage, setIpdPage] = useState(1);
  const [ipdTotal, setIpdTotal] = useState(0);

  // IPD Modals
  const [selectedAdmissionForRounds, setSelectedAdmissionForRounds] = useState(null);
  const [selectedAdmissionForNewRound, setSelectedAdmissionForNewRound] = useState(null);
  const [editingRoundTarget, setEditingRoundTarget] = useState(null);
  const appointmentApi = createAppointmentApiService(apiUrl, token);
  const consultationApi = createConsultationApiService(apiUrl, token);
  const ipdRoundApi = createIPDRoundApiService(apiUrl, token);
  const billingApi = createBillingApiService(apiUrl, token);

  // Billing State (Read-Only)
  const [bills, setBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [billsError, setBillsError] = useState(null);
  const [billsSearch, setBillsSearch] = useState('');
  const [billsStatusFilter, setBillsStatusFilter] = useState('ALL');
  const [viewBillTarget, setViewBillTarget] = useState(null);
  const todayStr = new Date().toISOString().split('T')[0];
  const loadDoctorBills = async () => {
    try {
      setLoadingBills(true);
      setBillsError(null);
      const res = await billingApi.getConsultationBills({
        paymentStatus: billsStatusFilter,
        search: billsSearch,
        limit: 50
      });
      setBills(res.data.bills || []);
    } catch (err) {
      setBillsError(err.message);
    } finally {
      setLoadingBills(false);
    }
  };

  // Load OPD Appointments
  const loadAppointments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await appointmentApi.getAppointments({
        status: statusFilter,
        date: dateFilter,
        search,
        limit: 50
      });
      setAppointments(res.data.appointments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load IPD Admissions
  const loadIPDAdmissions = async () => {
    try {
      setLoadingIPD(true);
      setError(null);
      const res = await ipdRoundApi.getAdmittedPatients({
        search: ipdSearch,
        status: ipdStatusFilter,
        myPatients: ipdMyPatientsOnly ? 'true' : 'false',
        page: ipdPage,
        limit: 50
      });
      setIpdAdmissions(res.data.admissions || []);
      setIpdTotal(res.data.pagination?.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingIPD(false);
    }
  };
  useEffect(() => {
    if (token) {
      if (activeWorkspaceTab === 'OPD') {
        loadAppointments();
      } else if (activeWorkspaceTab === 'IPD') {
        loadIPDAdmissions();
      } else if (activeWorkspaceTab === 'BILLING') {
        loadDoctorBills();
      }
    }
  }, [apiUrl, token, activeWorkspaceTab, statusFilter, dateFilter, ipdStatusFilter, ipdMyPatientsOnly, ipdPage, billsStatusFilter]);

  // OPD Actions
  const handleConfirm = async app => {
    try {
      await appointmentApi.confirmAppointment(app.id);
      setActionSuccess(`Appointment #${app.id} for ${app.patient_name} (Token #${app.token_number}) confirmed.`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleStartConsultation = async app => {
    try {
      await appointmentApi.updateStatus(app.id, 'IN_PROGRESS');
      setActionSuccess(`Consultation started for Token #${app.token_number} (${app.patient_name}).`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleCompleteConsultation = async app => {
    try {
      await appointmentApi.updateStatus(app.id, 'COMPLETED');
      setActionSuccess(`Consultation completed for Token #${app.token_number} (${app.patient_name}).`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };

  // OPD Metrics
  const pendingCount = appointments.filter(a => a.status === 'PENDING').length;
  const inWaitingCount = appointments.filter(a => a.status === 'IN_WAITING').length;
  const inProgressCount = appointments.filter(a => a.status === 'IN_PROGRESS').length;
  const completedCount = appointments.filter(a => a.status === 'COMPLETED').length;
  const admittedCount = appointments.filter(a => a.status === 'ADMITTED').length;

  // IPD Metrics
  const ipdAdmittedCount = ipdAdmissions.filter(a => a.status === 'ADMITTED').length;
  const ipdStableCount = ipdAdmissions.filter(a => a.latest_patient_condition === 'Stable').length;
  const ipdCriticalCount = ipdAdmissions.filter(a => a.latest_patient_condition === 'Critical').length;
  const ipdImprovingCount = ipdAdmissions.filter(a => a.latest_patient_condition === 'Improving').length;
  const ipdDischargeReadyCount = ipdAdmissions.filter(a => a.latest_patient_condition === 'Ready for Discharge').length;
  const getStatusBadgeVariant = status => {
    switch (status) {
      case 'CONFIRMED':
        return 'success';
      case 'IN_WAITING':
      case 'IN_PROGRESS':
        return 'info';
      case 'COMPLETED':
        return 'active';
      case 'ADMITTED':
        return 'info';
      case 'CANCELLED':
      case 'REJECTED':
        return 'danger';
      case 'PENDING':
      default:
        return 'warning';
    }
  };
  const getConditionStyle = condition => {
    switch (condition) {
      case 'Critical':
        return {
          cls: 'bg-red-50 text-red-600 border border-red-300',
          icon: '🚨'
        };
      case 'Improving':
        return {
          cls: 'bg-blue-50 text-blue-700 border border-blue-200',
          icon: '📈'
        };
      case 'Ready for Discharge':
        return {
          cls: 'bg-purple-50 text-purple-700 border border-purple-200',
          icon: '🏁'
        };
      case 'Stable':
      default:
        return {
          cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
          icon: '💚'
        };
    }
  };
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
            <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
              +
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Doctor Panel</h1>
              <span className="text-[11px] text-slate-500 font-medium">Clinical Workspace</span>
            </div>
          </div>
          <button
            type="button"
            className="md:hidden text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Sidebar Nav Links */}
        <div className="px-3 py-4 flex-1 overflow-y-auto">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2">
            Clinical Modules
          </div>
          <nav className="space-y-1.5">
            <button
              onClick={() => { setActiveWorkspaceTab('OPD'); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeWorkspaceTab === 'OPD'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <QueueIcon className="w-5 h-5 shrink-0" />
                <span>OPD Queue</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeWorkspaceTab === 'OPD' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {appointments.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveWorkspaceTab('IPD'); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeWorkspaceTab === 'IPD'
                  ? 'bg-purple-50 text-purple-700 font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <BedIcon className="w-5 h-5 shrink-0" />
                <span>IPD Rounds</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeWorkspaceTab === 'IPD' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {ipdTotal || ipdAdmissions.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveWorkspaceTab('BILLING'); loadDoctorBills(); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeWorkspaceTab === 'BILLING'
                  ? 'bg-teal-50 text-teal-700 font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <BillingIcon className="w-5 h-5 shrink-0" />
                <span>Consultation Bills</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeWorkspaceTab === 'BILLING' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {bills.length}
              </span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <StatusBadge status="active" label="DOCTOR" />
            {user?.specialization && (
              <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                {user.specialization}
              </span>
            )}
          </div>
          <div className="text-xs font-semibold text-slate-900 truncate">
            {user?.name || `Dr. ${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Physician'}
          </div>
          <div className="text-[11px] text-slate-500 truncate mb-3">{user?.email}</div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors shadow-2xs cursor-pointer"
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
              className="md:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-lg border border-slate-200 cursor-pointer"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-800">
              {activeWorkspaceTab === 'OPD' && 'OPD Outpatient Consultation Queue'}
              {activeWorkspaceTab === 'IPD' && 'Inpatient (IPD) Daily Rounds & Prescriptions'}
              {activeWorkspaceTab === 'BILLING' && 'Official Consultation Fee Records'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status="neutral" label="Port 3003" />
            {user?.hospitalName && (
              <span className="hidden sm:inline-flex text-xs text-slate-500 font-medium">
                {user.hospitalName}
              </span>
            )}
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto flex flex-col gap-6">

        {/* Action Alerts */}
        {actionSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm">
            ✅ {actionSuccess}
          </div>}
        {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
            ⚠️ {error}
          </div>}

        {/* ========================================================================= */}
        {/* VIEW 1: OPD CONSULTATION QUEUE                                            */}
        {/* ========================================================================= */}
        {activeWorkspaceTab === 'OPD' && <>
            {/* OPD Metric Cards Row */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Pending Requests</span>
                <div className="text-3xl font-extrabold text-amber-600 mt-1">{pendingCount}</div>
                <span className="text-xs text-amber-600">Awaiting doctor acceptance</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">In Waiting Lounge</span>
                <div className="text-3xl font-extrabold text-primary mt-1">{inWaitingCount}</div>
                <span className="text-xs text-primary">Checked in at OPD desk</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">In Consultation</span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">{inProgressCount}</div>
                <span className="text-xs text-purple-600">Active in clinical room</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Completed</span>
                <div className="text-3xl font-extrabold text-green-600 mt-1">{completedCount}</div>
                <span className="text-xs text-green-600">Consultations finished</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">IPD Admitted</span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">{admittedCount}</div>
                <span className="text-xs text-purple-600">Transferred to inpatient</span>
              </div>
            </div>

            {/* Main Appointment Queue Card */}
            <AppCard title="Clinical Appointment Schedule & OPD Consultation Queue" subtitle="Manage OPD appointments, accept patient bookings, record OPD consultations, and admit to IPD">
              {/* Controls Bar */}
              <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
                {/* Status Pills */}
                <div className="flex gap-2 flex-wrap">
                  {['ALL', 'PENDING', 'CONFIRMED', 'IN_WAITING', 'IN_PROGRESS', 'COMPLETED', 'ADMITTED'].map(st => <button key={st} onClick={() => setStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (statusFilter === st ? "border-primary" : "border-slate-300") + " " + (statusFilter === st ? "bg-sky-100" : "bg-white") + " " + (statusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (statusFilter === st ? "font-semibold" : "font-medium")}>
                      {st === 'ALL' ? 'All Queue' : st === 'ADMITTED' ? '🏥 IPD Admitted' : st}
                    </button>)}
                </div>

                {/* Date Quick Filter */}
                <div className="flex gap-2 items-center">
                  <button onClick={() => setDateFilter(dateFilter === todayStr ? '' : todayStr)} className={"py-1.5 px-3 rounded-md border border-slate-300 text-xs cursor-pointer" + " " + (dateFilter === todayStr ? "bg-primary" : "bg-white") + " " + (dateFilter === todayStr ? "text-white" : "text-slate-700") + " " + (dateFilter === todayStr ? "font-semibold" : "font-medium")}>
                    📅 Today Only
                  </button>

                  <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs" />

                  <form onSubmit={e => {
                e.preventDefault();
                loadAppointments();
              }} className="flex gap-1.5">
                    <input type="text" placeholder="Search patient / UHID / token..." value={search} onChange={e => setSearch(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs w-50" />
                    <LightButton variant="secondary" size="small" type="submit">
                      Search
                    </LightButton>
                  </form>
                </div>
              </div>

              {/* Appointments Table */}
              {loading ? <div className="p-10 text-center text-slate-500">
                  Loading assigned patient consultations...
                </div> : appointments.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🩺</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No appointments in queue
                  </div>
                  <div className="text-xs text-slate-500">
                    No scheduled consultations matching your active filter criteria.
                  </div>
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                        <th className="py-3 px-3.5">Token</th>
                        <th className="py-3 px-3.5">Patient Name & UHID</th>
                        <th className="py-3 px-3.5">Date & Time</th>
                        <th className="py-3 px-3.5">Chief Reason</th>
                        <th className="py-3 px-3.5">Status</th>
                        <th className="py-3 px-3.5 text-right">Workflow Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.map(app => <tr key={app.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                          {/* Token */}
                          <td className="py-3 px-3.5">
                            <span className="font-mono text-sm font-extrabold bg-blue-50 text-blue-700 py-1 px-2 rounded-md border border-blue-200">
                              #{app.token_number}
                            </span>
                          </td>

                          {/* Patient */}
                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">{app.patient_name}</div>
                            <div className="text-xs text-primary font-mono">{app.uhid}</div>
                          </td>

                          {/* Date & Time */}
                          <td className="py-3 px-3.5 text-slate-700">
                            <div>{String(app.appointment_date).split('T')[0]}</div>
                            <div className="text-xs text-slate-500">{app.appointment_time}</div>
                          </td>

                          {/* Reason */}
                          <td className="py-3 px-3.5 text-slate-600 max-w-[200px]">
                            {app.reason_for_visit ? <div className="whitespace-nowrap overflow-hidden truncate">
                                {app.reason_for_visit}
                              </div> : <span className="text-slate-400">Routine consultation</span>}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3.5">
                            <StatusBadge status={getStatusBadgeVariant(app.status)} label={app.status} />
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3.5 text-right">
                            <div className="inline-flex gap-1.5 items-center">
                              {/* Case 1: PENDING -> Confirm / Reject */}
                              {app.status === 'PENDING' && <>
                                  <LightButton variant="primary" size="small" onClick={() => handleConfirm(app)}>
                                    ✅ Accept
                                  </LightButton>
                                  <LightButton variant="danger" size="small" onClick={() => setRejectTarget(app)}>
                                    ✕ Decline
                                  </LightButton>
                                </>}

                              {/* Case 2: IN_WAITING -> Call into Consultation Room */}
                              {app.status === 'IN_WAITING' && <LightButton variant="primary" size="small" onClick={() => handleStartConsultation(app)}>
                                  🩺 Call Patient
                                </LightButton>}

                              {/* Case 3: IN_PROGRESS -> Open Consultation Modal & IPD Admission */}
                              {app.status === 'IN_PROGRESS' && <>
                                  <button title="Open Daily Consultation & E-Prescription Form" onClick={() => setConsultationTarget(app)} className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-md border-0 bg-primary text-white text-xs font-semibold cursor-pointer shadow-sm">
                                    🩺 Consultation
                                  </button>
                                  <button title="Admit patient to In-Patient Department (IPD)" onClick={() => setAdmitTarget(app)} className="inline-flex items-center gap-1 py-1.5 px-3 rounded-md border border-[#C4B5FD] bg-purple-50 text-purple-600 text-xs font-semibold cursor-pointer shadow-sm">
                                    🏥 Admit IPD
                                  </button>
                                </>}

                              {/* Case 4: ADMITTED -> IPD Badge & Records */}
                              {app.status === 'ADMITTED' && <span className="inline-flex items-center gap-1 py-1 px-2.5 rounded-md bg-purple-50 text-purple-700 text-xs font-semibold border border-[#DDD6FE]">
                                  🏥 Admitted IPD
                                </span>}

                              {/* Case 5: COMPLETED -> View Records */}
                              {app.status === 'COMPLETED' && <button title="View Consultation Record & Prescriptions" onClick={() => setHistoryTarget(app)} className="inline-flex items-center gap-1 py-[5px] px-2.5 rounded-md border border-sky-200 bg-sky-50 text-primary-700 text-xs font-semibold cursor-pointer">
                                  📜 Records
                                </button>}

                              {/* Patient History Icon Action */}
                              <button title="View Patient's Full Consultation History" onClick={() => setHistoryTarget(app)} className="inline-flex items-center gap-1 py-[5px] px-2 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-medium cursor-pointer">
                                👤 History
                              </button>

                              {/* View Case Details */}
                              <button title="View Full Appointment & Token Details" onClick={() => setSelectedAppId(app.id)} className="inline-flex items-center gap-1 py-[5px] px-2 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-medium cursor-pointer">
                                👁️ Details
                              </button>
                            </div>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </>}

        {/* ========================================================================= */}
        {/* VIEW 2: IPD DAILY CONSULTATION / PATIENT ROUNDS                           */}
        {/* ========================================================================= */}
        {activeWorkspaceTab === 'IPD' && <>
            {/* IPD Metric Cards */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Total Inpatients</span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">
                  {ipdAdmissions.length}
                </div>
                <span className="text-xs text-purple-600">Active inpatient admissions</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Stable Condition</span>
                <div className="text-3xl font-extrabold text-green-600 mt-1">
                  {ipdStableCount}
                </div>
                <span className="text-xs text-green-600">Normal vital signs</span>
              </div>

              <div className={"rounded-xl py-[18px] px-5" + " " + (ipdCriticalCount > 0 ? "bg-red-50" : "bg-white") + " " + (ipdCriticalCount > 0 ? "border border-red-300" : "border border-slate-200")}>
                <span className={"text-xs font-semibold uppercase" + " " + (ipdCriticalCount > 0 ? "text-red-800" : "text-slate-500")}>
                  Critical Patients
                </span>
                <div className="text-3xl font-extrabold text-red-600 mt-1">
                  {ipdCriticalCount}
                </div>
                <span className="text-xs text-red-600">Requires urgent monitoring</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Improving</span>
                <div className="text-3xl font-extrabold text-primary mt-1">
                  {ipdImprovingCount}
                </div>
                <span className="text-xs text-primary">Positive clinical trajectory</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Ready for Discharge</span>
                <div className="text-3xl font-extrabold text-purple-700 mt-1">
                  {ipdDischargeReadyCount}
                </div>
                <span className="text-xs text-purple-700">Eligible for discharge clearance</span>
              </div>
            </div>

            {/* Inpatients Table Card */}
            <AppCard title="Inpatient Ward Management & Daily Consultation Rounds" subtitle="Perform daily patient rounds (Morning, Evening, Emergency, Specialist), record vital signs, monitor clinical progression, and issue inpatient prescriptions">
              {/* Controls Bar */}
              <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
                {/* Status and Scope Filters */}
                <div className="flex gap-2 flex-wrap items-center">
                  {/* Status pills */}
                  {['ADMITTED', 'DISCHARGED', 'ALL'].map(st => <button key={st} onClick={() => setIpdStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (ipdStatusFilter === st ? "border-purple-600" : "border-slate-300") + " " + (ipdStatusFilter === st ? "bg-purple-50" : "bg-white") + " " + (ipdStatusFilter === st ? "text-purple-700" : "text-slate-600") + " " + (ipdStatusFilter === st ? "font-semibold" : "font-medium")}>
                      {st === 'ADMITTED' ? '🏥 Currently Admitted' : st === 'DISCHARGED' ? '🏁 Discharged' : 'All Admissions'}
                    </button>)}

                  <div className="w-[1px] h-6 bg-slate-200 my-0 mx-1" />

                  {/* My Patients toggle */}
                  <button onClick={() => setIpdMyPatientsOnly(!ipdMyPatientsOnly)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer flex items-center gap-1" + " " + (ipdMyPatientsOnly ? "border-primary" : "border-slate-300") + " " + (ipdMyPatientsOnly ? "bg-sky-100" : "bg-white") + " " + (ipdMyPatientsOnly ? "text-primary-700" : "text-slate-600") + " " + (ipdMyPatientsOnly ? "font-semibold" : "font-medium")}>
                    <span>{ipdMyPatientsOnly ? '👨‍⚕️ My Assigned Inpatients' : '👥 All Hospital Inpatients'}</span>
                  </button>
                </div>

                {/* Search & Refresh */}
                <div className="flex gap-2 items-center">
                  <form onSubmit={e => {
                e.preventDefault();
                loadIPDAdmissions();
              }} className="flex gap-1.5">
                    <input type="text" placeholder="Search patient, UHID, ADM#, ward, bed..." value={ipdSearch} onChange={e => setIpdSearch(e.target.value)} className="py-1.5 px-3 rounded-md border border-slate-300 text-xs w-60" />
                    <LightButton variant="secondary" size="small" type="submit">
                      Search
                    </LightButton>
                  </form>

                  <button onClick={loadIPDAdmissions} title="Refresh Inpatients List" className="py-1.5 px-3 rounded-md border border-slate-300 bg-white text-slate-600 text-xs cursor-pointer flex items-center gap-1">
                    🔄 Refresh
                  </button>
                </div>
              </div>

              {/* Inpatients Table */}
              {loadingIPD ? <div className="p-10 text-center text-slate-500">
                  Loading inpatient admissions...
                </div> : ipdAdmissions.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🏥</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No admitted patients found
                  </div>
                  <div className="text-xs text-slate-500">
                    No inpatient records match the selected filter criteria.
                  </div>
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                        <th className="py-3 px-3.5">Admission # & Date</th>
                        <th className="py-3 px-3.5">Patient Details</th>
                        <th className="py-3 px-3.5">Ward & Bed Location</th>
                        <th className="py-3 px-3.5">Admitting Doctor</th>
                        <th className="py-3 px-3.5">Patient Condition</th>
                        <th className="py-3 px-3.5">Rounds History</th>
                        <th className="py-3 px-3.5 text-right">Clinical Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ipdAdmissions.map(adm => {
                  const condStyle = getConditionStyle(adm.latest_patient_condition);
                  return <tr key={adm.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                            {/* Admission # & Date */}
                            <td className="py-3 px-3.5">
                              <div className="font-mono text-xs font-extrabold text-purple-600">
                                {adm.admission_number}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {new Date(adm.admission_date).toLocaleDateString()}
                              </div>
                              <span className={"inline-block mt-1 py-[1px] px-1.5 rounded text-[10px] font-bold" + " " + (adm.status === 'ADMITTED' ? "bg-green-50" : "bg-slate-100") + " " + (adm.status === 'ADMITTED' ? "text-green-800" : "text-slate-500") + " " + (adm.status === 'ADMITTED' ? "border border-green-200" : "border border-slate-200")}>
                                {adm.status}
                              </span>
                            </td>

                            {/* Patient Details */}
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-slate-900">{adm.patient_name}</div>
                              <div className="text-xs text-primary font-mono">
                                {adm.patient_uhid}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {adm.patient_gender} • {adm.patient_blood_group ? `${adm.patient_blood_group} • ` : ''}{adm.patient_phone}
                              </div>
                            </td>

                            {/* Ward & Bed */}
                            <td className="py-3 px-3.5">
                              {adm.ward_name ? <>
                                  <div className="font-semibold text-slate-700">
                                    {adm.ward_name}
                                  </div>
                                  <div className="text-xs text-emerald-600 font-bold font-mono">
                                    {adm.bed_number ? `Bed #${adm.bed_number}` : 'Unassigned Bed'}
                                  </div>
                                  {adm.ward_type && <span className="text-[11px] text-slate-500">({adm.ward_type})</span>}
                                </> : <span className="text-slate-400 italic">Pending Ward Allocation</span>}
                            </td>

                            {/* Doctor & Dept */}
                            <td className="py-3 px-3.5">
                              <div className="font-semibold text-slate-800">{adm.doctor_name}</div>
                              <div className="text-xs text-slate-500">
                                {adm.department_name || adm.doctor_specialization || 'General Medicine'}
                              </div>
                            </td>

                            {/* Latest Condition */}
                            <td className="py-3 px-3.5">
                              {adm.latest_patient_condition ? <div>
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${condStyle.cls}`}>
                                    <span>{condStyle.icon}</span>
                                    <span>{adm.latest_patient_condition}</span>
                                  </span>
                                  {adm.latest_round_time && <div className="text-[11px] text-slate-400 mt-1">
                                      Last: {new Date(adm.latest_round_time).toLocaleDateString()} {new Date(adm.latest_round_time).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                                    </div>}
                                </div> : <span className="text-xs text-slate-400 italic">
                                  No rounds recorded yet
                                </span>}
                            </td>

                            {/* Rounds Count */}
                            <td className="py-3 px-3.5">
                              <span className="inline-block py-1 px-2 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                                🩺 {adm.total_rounds_count || 0} {adm.total_rounds_count === 1 ? 'Round' : 'Rounds'}
                              </span>
                            </td>

                            {/* Clinical Actions */}
                            <td className="py-3 px-3.5 text-right">
                              <div className="inline-flex gap-2 items-center">
                                {/* Record Round (only for active admissions) */}
                                {adm.status === 'ADMITTED' && <button title="Record IPD Daily Round & Inpatient Prescriptions" onClick={() => setSelectedAdmissionForNewRound(adm)} className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-md border-0 bg-purple-600 text-white text-xs font-semibold cursor-pointer shadow-sm">
                                    <span>📝 Record Round</span>
                                  </button>}

                                {/* View Rounds History */}
                                <button title="View Longitudinal Daily Rounds History" onClick={() => setSelectedAdmissionForRounds(adm)} className="inline-flex items-center gap-1 py-1.5 px-3 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer">
                                  <span>👁️ Rounds History</span>
                                </button>
                              </div>
                            </td>
                          </tr>;
                })}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </>}

        {/* ========================================================================= */}
        {/* TAB 3: CONSULTATION BILLING (Read-Only) - Task 18                         */}
        {/* ========================================================================= */}
        {activeWorkspaceTab === 'BILLING' && <>
            {/* Read-Only Compliance Advisory Card */}
            <div className="bg-teal-50 border border-teal-200 rounded-xl py-3.5 px-[18px] flex items-center gap-3">
              <span className="text-2xl">🔒</span>
              <div className="text-xs text-secondary-800 leading-relaxed">
                <strong>Read-Only Billing Access:</strong> Doctors can view consultation bills and fee receipts associated with their appointments. Payment collection and cash confirmation are strictly managed by the Hospital Reception / Billing Desk.
              </div>
            </div>

            {/* Filter Toolbar */}
            <AppCard className="py-4 px-5">
              <div className="flex gap-3.5 flex-wrap items-center justify-between">
                <div className="flex gap-3 flex-[1_1_300px]">
                  <input type="text" placeholder="Search by Bill #, Patient name, or UHID..." value={billsSearch} onChange={e => setBillsSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadDoctorBills()} className="flex-1 py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
                  <select value={billsStatusFilter} onChange={e => setBillsStatusFilter(e.target.value)} className="py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                    <option value="ALL">All Statuses</option>
                    <option value="COMPLETED">COMPLETED (Paid)</option>
                    <option value="PENDING">PENDING (Awaiting Cash)</option>
                  </select>
                </div>
                <LightButton onClick={loadDoctorBills} disabled={loadingBills}>
                  🔄 Refresh Bills
                </LightButton>
              </div>
            </AppCard>

            {/* Bills Table */}
            <AppCard className="p-0 overflow-hidden">
              {loadingBills ? <div className="p-10 text-center text-slate-500">Loading consultation bills...</div> : bills.length === 0 ? <div className="p-10 text-center text-slate-500">No consultation bills found for your appointments.</div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">Bill #</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Appointment</th>
                        <th className="py-3 px-4 text-right">Consultation Fee</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Payment Status</th>
                        <th className="py-3 px-4 text-center">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bills.map(b => <tr key={b.id} className="border-b border-slate-100">
                          <td className="py-3 px-4 font-bold text-slate-900">{b.bill_number}</td>
                          <td className="py-3 px-4 text-slate-500">{b.bill_date ? String(b.bill_date).split('T')[0] : 'N/A'}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{b.patient_first_name} {b.patient_last_name}</div>
                            <div className="text-[11px] text-slate-500">UHID: {b.patient_uhid}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs text-slate-800">Token #{b.token_number}</div>
                            <div className="text-[11px] text-slate-500">{b.appointment_date} ({b.appointment_time})</div>
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-slate-900">
                            ₹{parseFloat(b.total_amount || b.consultation_fee || 0).toFixed(2)}
                          </td>
                          <td className="py-3 px-4">
                            <span className={"py-[3px] px-[7px] rounded text-[11px] font-bold" + " " + (b.payment_method === 'UPI_GPAY' ? "bg-blue-50" : "bg-slate-100") + " " + (b.payment_method === 'UPI_GPAY' ? "text-blue-700" : "text-slate-600")}>
                              {b.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={b.payment_status} />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button onClick={() => setViewBillTarget(b)} className="py-[5px] px-2.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-900 cursor-pointer">
                              👁️ View Receipt
                            </button>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </>}

        {/* Change Password Card */}
        <ChangePasswordCard mustChange={user?.mustChangePassword} onChangePassword={changePassword} />
      </main>
      </div>

      {/* OPD Modals */}
      <RejectAppointmentModal isOpen={!!rejectTarget} onClose={() => setRejectTarget(null)} appointment={rejectTarget} apiService={appointmentApi} onRejected={() => {
      setActionSuccess('Appointment request declined.');
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    }} />

      <DoctorAppointmentDetailsModal isOpen={!!selectedAppId} onClose={() => setSelectedAppId(null)} appointmentId={selectedAppId} apiService={appointmentApi} consultationApi={consultationApi} onStatusUpdated={() => {
      loadAppointments();
    }} onOpenConsultation={app => {
      setConsultationTarget(app);
    }} onViewConsultation={app => {
      setHistoryTarget(app);
    }} />

      <DoctorConsultationModal isOpen={!!consultationTarget} onClose={() => setConsultationTarget(null)} appointment={consultationTarget} consultationApi={consultationApi} onInitiateAdmission={app => {
      setAdmitTarget(app);
    }} onConsultationSubmitted={() => {
      setActionSuccess(`Consultation submitted and completed for ${consultationTarget?.patient_name} (Token #${consultationTarget?.token_number}).`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <ConsultationHistoryModal isOpen={!!historyTarget} onClose={() => setHistoryTarget(null)} appointment={historyTarget} consultationApi={consultationApi} />

      {admitTarget && <DoctorAdmitPatientModal appointment={admitTarget} onClose={() => setAdmitTarget(null)} onSuccess={admission => {
      setActionSuccess(`Patient ${admission.patient_name || admitTarget.patient_name} successfully admitted to IPD (Admission #${admission.admission_number}).`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />}

      {/* ========================================================================= */}
      {/* IPD MODALS                                                                */}
      {/* ========================================================================= */}
      <AddIPDRoundModal isOpen={!!selectedAdmissionForNewRound} onClose={() => setSelectedAdmissionForNewRound(null)} admission={selectedAdmissionForNewRound} apiService={ipdRoundApi} onSuccess={msg => {
      setActionSuccess(msg || 'Daily consultation round recorded successfully.');
      loadIPDAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <IPDRoundsHistoryModal isOpen={!!selectedAdmissionForRounds} onClose={() => setSelectedAdmissionForRounds(null)} admissionId={selectedAdmissionForRounds?.id} apiService={ipdRoundApi} onOpenRecordRound={adm => {
      setSelectedAdmissionForNewRound(adm);
    }} onOpenEditRound={round => {
      setEditingRoundTarget(round);
    }} />

      <EditIPDRoundModal isOpen={!!editingRoundTarget} onClose={() => setEditingRoundTarget(null)} round={editingRoundTarget} apiService={ipdRoundApi} onSuccess={msg => {
      setActionSuccess(msg || 'Daily round updated successfully.');
      loadIPDAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      {/* Doctor View Receipt Modal */}
      {viewBillTarget && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="m-0 text-base font-extrabold text-slate-900">🧾 Consultation Fee Receipt</h3>
              <button onClick={() => setViewBillTarget(null)} className="bg-transparent border-0 text-lg cursor-pointer text-slate-500">✕</button>
            </div>
            <div className="p-6">
              <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                <h3 className="m-0 text-xl font-extrabold text-slate-900">{viewBillTarget.hospital_name || 'Hospital Management System'}</h3>
                <div className="text-xs text-slate-500 mt-1">Outpatient Consultation Fee Receipt</div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs mb-4">
                <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-bold">PATIENT</div>
                  <div className="font-bold text-slate-900">{viewBillTarget.patient_first_name} {viewBillTarget.patient_last_name}</div>
                  <div className="text-slate-600">UHID: {viewBillTarget.patient_uhid}</div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-bold">APPOINTMENT</div>
                  <div className="font-bold text-slate-900">Token #{viewBillTarget.token_number}</div>
                  <div className="text-slate-600">{viewBillTarget.appointment_date} at {viewBillTarget.appointment_time}</div>
                </div>
              </div>
              <table className="w-full border-collapse text-xs mb-4">
                <tbody>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Bill Number:</td><td className="p-1.5 font-bold">{viewBillTarget.bill_number}</td></tr>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Payment Method:</td><td className="p-1.5 font-semibold">{viewBillTarget.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}</td></tr>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Payment Status:</td><td className="p-1.5"><StatusBadge status={viewBillTarget.payment_status} /></td></tr>
                  {viewBillTarget.paid_at && <tr><td className="p-1.5 text-slate-500">Paid Date:</td><td className="p-1.5 text-emerald-600 font-semibold">{new Date(viewBillTarget.paid_at).toLocaleString()}</td></tr>}
                </tbody>
              </table>
              <div className="flex justify-between text-base font-extrabold bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-emerald-600">
                <span>Consultation Fee:</span>
                <span>₹{parseFloat(viewBillTarget.total_amount || viewBillTarget.consultation_fee || 0).toFixed(2)}</span>
              </div>
            </div>
            <div className="py-3.5 px-6 border-t border-slate-200 flex justify-end gap-2.5 bg-slate-50">
              <button onClick={() => window.print()} className="py-[7px] px-4 rounded-md bg-primary text-white border-0 font-bold cursor-pointer">🖨️ Print</button>
              <button onClick={() => setViewBillTarget(null)} className="py-[7px] px-4 rounded-md bg-white border border-slate-300 text-slate-600 font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>}
    </div>
  );
}