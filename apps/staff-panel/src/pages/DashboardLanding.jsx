import React, { useState, useEffect } from 'react';
import {
  AppCard,
  StatusBadge,
  LightButton,
  ChangePasswordCard,
  CalendarIcon,
  LabIcon,
  PillIcon,
  AdmissionIcon,
  BillingIcon,
  ProfileIcon,
  LogoutIcon,
  MenuIcon,
  CloseIcon,
  DashboardIcon,
  QueueIcon,
} from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createAppointmentApiService } from '../api/appointmentApi.js';
import { createLaboratoryApiService } from '../api/laboratoryApi.js';
import { createPharmacyApiService } from '../api/pharmacyApi.js';
import { createAdmissionApiService } from '../api/admissionApi.js';
import { createBillingApiService } from '../api/billingApi.js';
import StaffBookAppointmentModal from '../components/StaffBookAppointmentModal.jsx';
import CollectPaymentModal from '../components/CollectPaymentModal.jsx';
import UploadLabReportModal from '../components/UploadLabReportModal.jsx';
import ViewLabReportModal from '../components/ViewLabReportModal.jsx';
import CollectLabPaymentModal from '../components/CollectLabPaymentModal.jsx';
import UpdateLabStatusModal from '../components/UpdateLabStatusModal.jsx';
import { DispensePrescriptionModal } from '../components/DispensePrescriptionModal.jsx';
import { ViewPharmacyBillModal } from '../components/ViewPharmacyBillModal.jsx';
import { CollectPharmacyPaymentModal } from '../components/CollectPharmacyPaymentModal.jsx';
import StaffViewAdmissionModal from '../components/StaffViewAdmissionModal.jsx';
import StaffCreateAdmissionModal from '../components/StaffCreateAdmissionModal.jsx';
import StaffDischargeModal from '../components/StaffDischargeModal.jsx';
import StaffAllocateBedModal from '../components/StaffAllocateBedModal.jsx';
import StaffTransferBedModal from '../components/StaffTransferBedModal.jsx';
export default function DashboardLanding() {
  const {
    user,
    apiUrl,
    token,
    logout,
    changePassword
  } = useAuth();

  // Navigation Tab: 'opd' | 'laboratory'
  const [activeTab, setActiveTab] = useState('opd');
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
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState(null);

  // Laboratory State
  const [labOrders, setLabOrders] = useState([]);
  const [labLoading, setLabLoading] = useState(false);
  const [labError, setLabError] = useState(null);

  // Laboratory Filters
  const [labStatusFilter, setLabStatusFilter] = useState('ALL');
  const [labPaymentFilter, setLabPaymentFilter] = useState('ALL');
  const [labDateFilter, setLabDateFilter] = useState('');
  const [labSearch, setLabSearch] = useState('');

  // Laboratory Modals
  const [uploadLabOrder, setUploadLabOrder] = useState(null);
  const [viewLabReportId, setViewLabReportId] = useState(null);
  const [payLabOrder, setPayLabOrder] = useState(null);
  const [statusLabOrder, setStatusLabOrder] = useState(null);

  // Pharmacy State
  const [pharmacySubTab, setPharmacySubTab] = useState('dashboard'); // 'dashboard' | 'transactions' | 'queue' | 'bills' | 'inventory' | 'refunds'
  const [prescriptions, setPrescriptions] = useState([]);
  const [pharmacyBills, setPharmacyBills] = useState([]);
  const [pharmacyMedicines, setPharmacyMedicines] = useState([]);
  const [pharmacyLoading, setPharmacyLoading] = useState(false);
  const [pharmacyError, setPharmacyError] = useState(null);

  // Pharmacy Dashboard State
  const [pharmacyDashboard, setPharmacyDashboard] = useState(null);
  const [loadingPharmDashboard, setLoadingPharmDashboard] = useState(false);

  // Pharmacy Transaction History State
  const [pharmacyTransactions, setPharmacyTransactions] = useState([]);
  const [loadingPharmTransactions, setLoadingPharmTransactions] = useState(false);
  const [pharmTxSearch, setPharmTxSearch] = useState('');
  const [pharmTxStartDate, setPharmTxStartDate] = useState('');
  const [pharmTxEndDate, setPharmTxEndDate] = useState('');
  const [pharmTxPaymentStatus, setPharmTxPaymentStatus] = useState('ALL');
  const [pharmTxDispensingStatus, setPharmTxDispensingStatus] = useState('ALL');
  const [pharmTxPage, setPharmTxPage] = useState(1);
  const [pharmTxPagination, setPharmTxPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Pharmacy Refund History State
  const [pharmacyRefunds, setPharmacyRefunds] = useState([]);
  const [loadingPharmRefunds, setLoadingPharmRefunds] = useState(false);

  // Pharmacy Filters
  const [rxStatusFilter, setRxStatusFilter] = useState('ALL');
  const [rxSearch, setRxSearch] = useState('');
  const [billStatusFilter, setBillStatusFilter] = useState('ALL');
  const [billSearch, setBillSearch] = useState('');
  const [medicineSearch, setMedicineSearch] = useState('');

  // Pharmacy Modals
  const [dispensePrescriptionId, setDispensePrescriptionId] = useState(null);
  const [viewBillId, setViewBillId] = useState(null);
  const [payBill, setPayBill] = useState(null);

  // IPD Admissions State
  const [admissions, setAdmissions] = useState([]);
  const [admissionsLoading, setAdmissionsLoading] = useState(false);
  const [admissionsError, setAdmissionsError] = useState(null);
  const [admissionStatusFilter, setAdmissionStatusFilter] = useState('ALL');
  const [admissionSearch, setAdmissionSearch] = useState('');
  const [admissionDateFrom, setAdmissionDateFrom] = useState('');
  const [admissionDateTo, setAdmissionDateTo] = useState('');

  // IPD Admissions Modals
  const [selectedAdmissionId, setSelectedAdmissionId] = useState(null);
  const [showCreateAdmissionModal, setShowCreateAdmissionModal] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [allocateBedTarget, setAllocateBedTarget] = useState(null);
  const [transferBedTarget, setTransferBedTarget] = useState(null);
  const appointmentApi = createAppointmentApiService(apiUrl, token);
  const laboratoryApi = createLaboratoryApiService(apiUrl, token);
  const pharmacyApi = createPharmacyApiService(apiUrl, token);
  const admissionApi = createAdmissionApiService(apiUrl, token);
  const billingApi = createBillingApiService(apiUrl, token);
  const todayStr = new Date().toISOString().split('T')[0];

  // Consultation Billing State
  const [billingBills, setBillingBills] = useState([]);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState(null);
  const [billingStatusFilter, setBillingStatusFilter] = useState('ALL');
  const [billingSearch, setBillingSearch] = useState('');
  const [billingViewBill, setBillingViewBill] = useState(null);
  const [billingConfirmTarget, setBillingConfirmTarget] = useState(null);
  const [billingConfirmRef, setBillingConfirmRef] = useState('');
  const [billingConfirming, setBillingConfirming] = useState(false);
  const [billingConfirmError, setBillingConfirmError] = useState(null);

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

  // Load Laboratory Orders
  const loadLabOrders = async () => {
    try {
      setLabLoading(true);
      setLabError(null);
      const res = await laboratoryApi.getOrders({
        status: labStatusFilter,
        paymentStatus: labPaymentFilter,
        date: labDateFilter,
        search: labSearch,
        limit: 50
      });
      setLabOrders(res.data.orders || []);
    } catch (err) {
      setLabError(err.message);
    } finally {
      setLabLoading(false);
    }
  };

  // Load Prescriptions
  const loadPrescriptions = async () => {
    try {
      setPharmacyLoading(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getPrescriptions({
        status: rxStatusFilter,
        search: rxSearch,
        limit: 50
      });
      setPrescriptions(res.data.prescriptions || []);
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setPharmacyLoading(false);
    }
  };

  // Load Pharmacy Bills
  const loadPharmacyBills = async () => {
    try {
      setPharmacyLoading(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getBills({
        paymentStatus: billStatusFilter,
        search: billSearch,
        limit: 50
      });
      setPharmacyBills(res.data.bills || []);
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setPharmacyLoading(false);
    }
  };

  // Load Hospital Pharmacy Medicines
  const loadPharmacyMedicines = async () => {
    try {
      setPharmacyLoading(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getMedicines({
        search: medicineSearch,
        limit: 100
      });
      setPharmacyMedicines(res.data.medicines || []);
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setPharmacyLoading(false);
    }
  };
  const loadPharmacyDashboard = async () => {
    try {
      setLoadingPharmDashboard(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getDashboard();
      setPharmacyDashboard(res.data);
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setLoadingPharmDashboard(false);
    }
  };
  const loadPharmacyTransactions = async () => {
    try {
      setLoadingPharmTransactions(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getTransactions({
        search: pharmTxSearch,
        startDate: pharmTxStartDate || undefined,
        endDate: pharmTxEndDate || undefined,
        paymentStatus: pharmTxPaymentStatus,
        dispensingStatus: pharmTxDispensingStatus,
        page: pharmTxPage,
        limit: 15
      });
      setPharmacyTransactions(res.data?.transactions || []);
      setPharmTxPagination(res.data?.pagination || {
        total: 0,
        totalPages: 1
      });
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setLoadingPharmTransactions(false);
    }
  };
  const loadPharmacyRefunds = async () => {
    try {
      setLoadingPharmRefunds(true);
      setPharmacyError(null);
      const res = await pharmacyApi.getRefunds({
        limit: 50
      });
      setPharmacyRefunds(res.data?.refunds || []);
    } catch (err) {
      setPharmacyError(err.message);
    } finally {
      setLoadingPharmRefunds(false);
    }
  };

  // Load Inpatient (IPD) Admissions
  const loadAdmissions = async () => {
    try {
      setAdmissionsLoading(true);
      setAdmissionsError(null);
      const res = await admissionApi.getAdmissions({
        status: admissionStatusFilter,
        search: admissionSearch,
        dateFrom: admissionDateFrom,
        dateTo: admissionDateTo,
        limit: 50
      });
      setAdmissions(res.data.admissions || []);
    } catch (err) {
      setAdmissionsError(err.message);
    } finally {
      setAdmissionsLoading(false);
    }
  };

  // Load Consultation Bills
  const loadBillingBills = async () => {
    try {
      setBillingLoading(true);
      setBillingError(null);
      const res = await billingApi.getConsultationBills({
        paymentStatus: billingStatusFilter,
        search: billingSearch,
        limit: 50
      });
      setBillingBills(res.data.bills || []);
    } catch (err) {
      setBillingError(err.message);
    } finally {
      setBillingLoading(false);
    }
  };
  const handleConfirmBillingCash = async e => {
    e.preventDefault();
    if (!billingConfirmTarget) return;
    try {
      setBillingConfirming(true);
      setBillingConfirmError(null);
      await billingApi.confirmCashPayment(billingConfirmTarget.id, {
        paymentMethod: 'CASH',
        transactionReference: billingConfirmRef
      });
      setActionSuccess(`Cash payment confirmed for bill ${billingConfirmTarget.bill_number}. Official receipt generated.`);
      setBillingConfirmTarget(null);
      setBillingConfirmRef('');
      loadBillingBills();
      if (activeTab === 'opd') loadAppointments();
      setTimeout(() => setActionSuccess(null), 6000);
    } catch (err) {
      setBillingConfirmError(err.message);
    } finally {
      setBillingConfirming(false);
    }
  };
  useEffect(() => {
    if (token) {
      if (activeTab === 'opd') {
        loadAppointments();
      } else if (activeTab === 'laboratory') {
        loadLabOrders();
      } else if (activeTab === 'pharmacy') {
        if (pharmacySubTab === 'dashboard') {
          loadPharmacyDashboard();
        } else if (pharmacySubTab === 'transactions') {
          loadPharmacyTransactions();
        } else if (pharmacySubTab === 'queue') {
          loadPrescriptions();
        } else if (pharmacySubTab === 'bills') {
          loadPharmacyBills();
        } else if (pharmacySubTab === 'inventory') {
          loadPharmacyMedicines();
        } else if (pharmacySubTab === 'refunds') {
          loadPharmacyRefunds();
        }
      } else if (activeTab === 'admissions') {
        loadAdmissions();
      } else if (activeTab === 'billing') {
        loadBillingBills();
      }
    }
  }, [apiUrl, token, activeTab, billingStatusFilter, statusFilter, dateFilter, labStatusFilter, labPaymentFilter, labDateFilter, pharmacySubTab, rxStatusFilter, billStatusFilter, admissionStatusFilter, admissionDateFrom, admissionDateTo, pharmTxPaymentStatus, pharmTxDispensingStatus, pharmTxPage]);
  const handleCheckIn = async app => {
    try {
      await appointmentApi.updateStatus(app.id, 'IN_WAITING');
      setActionSuccess(`Patient ${app.patient_name} (Token #${app.token_number}) checked in to OPD Waiting Room.`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleCancel = async app => {
    const reason = window.prompt(`Enter reason to cancel appointment for ${app.patient_name}:`);
    if (reason === null) return;
    try {
      await appointmentApi.cancelAppointment(app.id, {
        reason
      });
      setActionSuccess(`Appointment #${app.id} cancelled.`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };

  // OPD Metrics
  const pendingPaymentsCount = appointments.filter(a => a.payment_status === 'PENDING').length;
  const inWaitingCount = appointments.filter(a => a.status === 'IN_WAITING').length;
  const confirmedCount = appointments.filter(a => a.status === 'CONFIRMED').length;

  // Lab Metrics
  const labOrderedCount = labOrders.filter(o => o.test_status === 'ORDERED').length;
  const labProcessingCount = labOrders.filter(o => ['SAMPLE_COLLECTED', 'PROCESSING'].includes(o.test_status)).length;
  const labCompletedCount = labOrders.filter(o => o.test_status === 'COMPLETED').length;
  const labUnpaidCount = labOrders.filter(o => o.payment_status === 'UNPAID').length;
  const getStatusBadgeVariant = status => {
    switch (status) {
      case 'CONFIRMED':
        return 'success';
      case 'IN_WAITING':
      case 'IN_PROGRESS':
        return 'info';
      case 'COMPLETED':
        return 'active';
      case 'CANCELLED':
      case 'REJECTED':
        return 'danger';
      case 'PENDING':
      default:
        return 'warning';
    }
  };
  const getLabStatusBadgeStyle = status => {
    switch (status) {
      case 'ORDERED':
        return {
          cls: 'bg-amber-100 text-amber-800',
          label: 'Ordered / Awaiting Sample'
        };
      case 'SAMPLE_COLLECTED':
        return {
          cls: 'bg-indigo-100 text-indigo-800',
          label: 'Sample Collected'
        };
      case 'PROCESSING':
        return {
          cls: 'bg-purple-100 text-purple-800',
          label: 'Diagnostic Processing'
        };
      case 'COMPLETED':
        return {
          cls: 'bg-green-100 text-emerald-800',
          label: 'Completed'
        };
      case 'CANCELLED':
        return {
          cls: 'bg-red-100 text-red-800',
          label: 'Cancelled'
        };
      default:
        return {
          cls: 'bg-slate-100 text-slate-600',
          label: status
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
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-lg shadow-sm">
              +
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Staff Panel</h1>
              <span className="text-[11px] text-slate-500 font-medium">Hospital Operations</span>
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
            Operations Desks
          </div>
          <nav className="space-y-1">
            <button
              onClick={() => { setActiveTab('opd'); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'opd'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <CalendarIcon className="w-5 h-5 shrink-0" />
                <span>OPD Reception</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeTab === 'opd' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {appointments.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab('laboratory'); loadLabOrders(); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'laboratory'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <LabIcon className="w-5 h-5 shrink-0" />
                <span>Laboratory</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeTab === 'laboratory' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {labOrders.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab('pharmacy'); loadPharmacyData(); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'pharmacy'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <PillIcon className="w-5 h-5 shrink-0" />
                <span>Pharmacy Desk</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeTab === 'pharmacy' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {pharmacyBills.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab('admissions'); loadAdmissions(); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'admissions'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <AdmissionIcon className="w-5 h-5 shrink-0" />
                <span>IPD Admissions</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeTab === 'admissions' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {admissions.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab('billing'); loadBillingBills(); setMobileOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'billing'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <BillingIcon className="w-5 h-5 shrink-0" />
                <span>Consultation Bills</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                activeTab === 'billing' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {billingBills.length}
              </span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <StatusBadge status="active" label="STAFF" />
            {user?.staffType && (
              <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded uppercase">
                {user.staffType}
              </span>
            )}
          </div>
          <div className="text-xs font-semibold text-slate-900 truncate">
            {user?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Staff Member'}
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
              {activeTab === 'opd' && 'OPD Outpatient Reception & Token Management'}
              {activeTab === 'laboratory' && 'Laboratory Diagnostic Orders & Specimen Processing'}
              {activeTab === 'pharmacy' && 'Pharmacy Medicine Dispensing & Inventory'}
              {activeTab === 'admissions' && 'Inpatient (IPD) Admissions & Bed Management'}
              {activeTab === 'billing' && 'Consultation Fee Collection & Cash Desk'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status="neutral" label="Port 3004" />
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
        {actionSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 sm:p-4 text-sm font-medium shadow-sm">
            ✅ {actionSuccess}
          </div>}
        {(error || labError || pharmacyError) && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 sm:p-4 text-sm font-medium shadow-sm">
            ⚠️ {error || labError || pharmacyError}
          </div>}

        {/* TAB 1: OPD RECEPTION DESK */}
        {activeTab === 'opd' && <>
            {/* Metric Cards */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Confirmed Queue</span>
                <div className="text-3xl font-extrabold text-primary mt-1">{confirmedCount}</div>
                <span className="text-xs text-primary">Expected for OPD consultation</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">In Waiting Room</span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">{inWaitingCount}</div>
                <span className="text-xs text-purple-600">Checked in & seated</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Uncollected Fees</span>
                <div className="text-3xl font-extrabold text-amber-600 mt-1">{pendingPaymentsCount}</div>
                <span className="text-xs text-amber-600">Pending fee collection</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Total Loaded</span>
                <div className="text-3xl font-extrabold text-green-600 mt-1">{appointments.length}</div>
                <span className="text-xs text-green-600">Appointments in scope</span>
              </div>
            </div>

            {/* Main Appointment Desk Card */}
            <AppCard title="Reception OPD Desk & Token Management" subtitle="Walk-in appointment registration, patient check-in to waiting lounge, and consultation billing">
              {/* Controls Bar */}
              <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
                {/* Status Pills */}
                <div className="flex gap-2 flex-wrap">
                  {['ALL', 'CONFIRMED', 'IN_WAITING', 'IN_PROGRESS', 'COMPLETED', 'PENDING'].map(st => <button key={st} onClick={() => setStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (statusFilter === st ? "border-primary" : "border-slate-300") + " " + (statusFilter === st ? "bg-sky-100" : "bg-white") + " " + (statusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (statusFilter === st ? "font-semibold" : "font-medium")}>
                      {st === 'ALL' ? 'All Queue' : st}
                    </button>)}
                </div>

                {/* Quick Action Button */}
                <LightButton variant="primary" onClick={() => setIsBookOpen(true)}>
                  ➕ Walk-in Appointment Booking
                </LightButton>
              </div>

              {/* Search & Date Filter Sub-bar */}
              <div className="flex gap-2.5 items-center mb-4 flex-wrap">
                <button onClick={() => setDateFilter(dateFilter === todayStr ? '' : todayStr)} className={"py-2 px-3.5 rounded-md border border-slate-300 text-xs cursor-pointer" + " " + (dateFilter === todayStr ? "bg-primary" : "bg-white") + " " + (dateFilter === todayStr ? "text-white" : "text-slate-700") + " " + (dateFilter === todayStr ? "font-semibold" : "font-medium")}>
                  📅 Today Only
                </button>

                <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="py-[7px] px-2.5 rounded-md border border-slate-300 text-xs" />

                <form onSubmit={e => {
              e.preventDefault();
              loadAppointments();
            }} className="flex gap-1.5 flex-1 min-w-60">
                  <input type="text" placeholder="Search patient, UHID, doctor, token..." value={search} onChange={e => setSearch(e.target.value)} className="w-full py-[7px] px-3 rounded-md border border-slate-300 text-xs" />
                  <LightButton variant="secondary" size="small" type="submit">
                    Search
                  </LightButton>
                </form>
              </div>

              {/* Appointments Table */}
              {loading ? <div className="p-10 text-center text-slate-500">
                  Loading hospital appointments...
                </div> : appointments.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">📋</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No appointments found
                  </div>
                  <div className="text-xs text-slate-500 mb-4">
                    No records match your active search or filter.
                  </div>
                  <LightButton variant="primary" onClick={() => setIsBookOpen(true)}>
                    Book Walk-in Patient
                  </LightButton>
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                        <th className="py-3 px-3.5">Token</th>
                        <th className="py-3 px-3.5">Patient & UHID</th>
                        <th className="py-3 px-3.5">Doctor & Dept</th>
                        <th className="py-3 px-3.5">Date / Time</th>
                        <th className="py-3 px-3.5">Status</th>
                        <th className="py-3 px-3.5">Consultation Fee</th>
                        <th className="py-3 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.map(app => <tr key={app.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                          <td className="py-3 px-3.5">
                            <span className="font-mono text-xs font-extrabold bg-blue-50 text-blue-700 py-[3px] px-2 rounded border border-blue-200">
                              #{app.token_number}
                            </span>
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">{app.patient_name}</div>
                            <div className="text-[11px] text-primary font-mono">{app.uhid}</div>
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-700">{app.doctor_name}</div>
                            <div className="text-xs text-slate-500">{app.department_name}</div>
                          </td>

                          <td className="py-3 px-3.5 text-slate-700">
                            <div>{String(app.appointment_date).split('T')[0]}</div>
                            <div className="text-xs text-slate-500">{app.appointment_time}</div>
                          </td>

                          <td className="py-3 px-3.5">
                            <StatusBadge status={getStatusBadgeVariant(app.status)} label={app.status} />
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">₹{app.consultation_fee}</div>
                            <span className={"text-[11px] font-bold py-[1px] px-1.5 rounded-xl" + " " + (app.payment_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (app.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                              {app.payment_status}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-right">
                            <div className="flex gap-1.5 justify-end items-center">
                              {app.status === 'CONFIRMED' && <LightButton variant="primary" size="small" onClick={() => handleCheckIn(app)}>
                                  Check In
                                </LightButton>}

                              {app.payment_status === 'PENDING' && <LightButton variant="secondary" size="small" onClick={() => setPaymentTarget(app)}>
                                  Collect ₹
                                </LightButton>}

                              {['PENDING', 'CONFIRMED', 'IN_WAITING'].includes(app.status) && <LightButton variant="danger" size="small" onClick={() => handleCancel(app)}>
                                  ✕
                                </LightButton>}
                            </div>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </>}

        {/* TAB 2: LABORATORY & INVESTIGATION WORKSPACE */}
        {activeTab === 'laboratory' && <>
            {/* Lab Metrics */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Awaiting Sample</span>
                <div className="text-3xl font-extrabold text-amber-600 mt-1">{labOrderedCount}</div>
                <span className="text-xs text-amber-600">Tests ordered by doctors</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">In Diagnostics</span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">{labProcessingCount}</div>
                <span className="text-xs text-purple-600">Sample collected / analyzing</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Completed Reports</span>
                <div className="text-3xl font-extrabold text-green-600 mt-1">{labCompletedCount}</div>
                <span className="text-xs text-green-600">Verified & available to doctor</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
                <span className="text-xs text-slate-500 font-semibold uppercase">Uncollected Test Fees</span>
                <div className="text-3xl font-extrabold text-red-600 mt-1">{labUnpaidCount}</div>
                <span className="text-xs text-red-600">Pending lab bill payment</span>
              </div>
            </div>

            {/* Main Laboratory Workspace Card */}
            <AppCard title="Laboratory & Investigation Workflow Desk" subtitle="Track investigation orders, collect diagnostic fees, process specimens, and upload verified lab reports">
              {/* Filter Pills */}
              <div className="flex justify-between items-center flex-wrap gap-3 mb-4">
                {/* Status Pills */}
                <div className="flex gap-2 flex-wrap">
                  {['ALL', 'ORDERED', 'SAMPLE_COLLECTED', 'PROCESSING', 'COMPLETED', 'CANCELLED'].map(st => <button key={st} onClick={() => setLabStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (labStatusFilter === st ? "border-primary" : "border-slate-300") + " " + (labStatusFilter === st ? "bg-sky-100" : "bg-white") + " " + (labStatusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (labStatusFilter === st ? "font-bold" : "font-medium")}>
                      {st === 'ALL' ? 'All Orders' : st}
                    </button>)}
                </div>

                {/* Payment Status Filter */}
                <div className="flex gap-1.5 items-center">
                  <span className="text-xs text-slate-500 font-semibold">Payment:</span>
                  {['ALL', 'PAID', 'UNPAID'].map(pst => <button key={pst} onClick={() => setLabPaymentFilter(pst)} className={"py-1 px-2.5 rounded-2xl border border-slate-200 text-[11px] cursor-pointer" + " " + (labPaymentFilter === pst ? "border-secondary" : "border-slate-300") + " " + (labPaymentFilter === pst ? "bg-teal-100" : "bg-white") + " " + (labPaymentFilter === pst ? "text-secondary" : "text-slate-600") + " " + (labPaymentFilter === pst ? "font-bold" : "font-medium")}>
                      {pst}
                    </button>)}
                </div>
              </div>

              {/* Search & Date Filter Sub-bar */}
              <div className="flex gap-2.5 items-center mb-4 flex-wrap">
                <button onClick={() => setLabDateFilter(labDateFilter === todayStr ? '' : todayStr)} className={"py-2 px-3.5 rounded-md border border-slate-300 text-xs cursor-pointer" + " " + (labDateFilter === todayStr ? "bg-primary" : "bg-white") + " " + (labDateFilter === todayStr ? "text-white" : "text-slate-700") + " " + (labDateFilter === todayStr ? "font-semibold" : "font-medium")}>
                  📅 Today Only
                </button>

                <input type="date" value={labDateFilter} onChange={e => setLabDateFilter(e.target.value)} className="py-[7px] px-2.5 rounded-md border border-slate-300 text-xs" />

                <form onSubmit={e => {
              e.preventDefault();
              loadLabOrders();
            }} className="flex gap-1.5 flex-1 min-w-60">
                  <input type="text" placeholder="Search by patient name, UHID, token, or test name..." value={labSearch} onChange={e => setLabSearch(e.target.value)} className="w-full py-[7px] px-3 rounded-md border border-slate-300 text-xs" />
                  <LightButton variant="secondary" size="small" type="submit">
                    Search
                  </LightButton>
                </form>
              </div>

              {/* Laboratory Orders Table */}
              {labLoading ? <div className="p-10 text-center text-slate-500">
                  Loading laboratory investigation orders...
                </div> : labOrders.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🔬</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No laboratory orders found
                  </div>
                  <div className="text-xs text-slate-500">
                    No investigation requests match your current filters.
                  </div>
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                        <th className="py-3 px-3.5">Order & Token</th>
                        <th className="py-3 px-3.5">Patient Profile</th>
                        <th className="py-3 px-3.5">Investigation Test</th>
                        <th className="py-3 px-3.5">Doctor & Date</th>
                        <th className="py-3 px-3.5">Test Fee</th>
                        <th className="py-3 px-3.5">Status</th>
                        <th className="py-3 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {labOrders.map(order => {
                  const statusBadge = getLabStatusBadgeStyle(order.test_status);
                  return <tr key={order.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                            {/* Order & Token */}
                            <td className="py-3 px-3.5">
                              <span className="font-mono text-xs font-extrabold bg-blue-50 text-blue-700 py-0.5 px-1.5 rounded border border-blue-200">
                                #{order.token_number}
                              </span>
                              <div className="text-[11px] text-slate-500 mt-[3px]">
                                Lab #{order.id}
                              </div>
                            </td>

                            {/* Patient Profile */}
                            <td className="py-3 px-3.5">
                              <div className="font-semibold text-slate-900">{order.patient_name}</div>
                              <div className="text-[11px] text-primary font-mono">
                                {order.uhid}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {order.patient_gender} • {order.patient_phone}
                              </div>
                            </td>

                            {/* Investigation Test */}
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-slate-900">{order.test_name}</div>
                              <div className="text-xs text-slate-500">
                                Code: <strong>{order.test_code}</strong> • Category: {order.category}
                              </div>
                              {order.sample_type && <div className="text-[11px] text-primary-700 mt-0.5">
                                  Sample: {order.sample_type}
                                </div>}
                            </td>

                            {/* Prescribing Doctor & Date */}
                            <td className="py-3 px-3.5 text-slate-700">
                              <div className="font-semibold">{order.doctor_name}</div>
                              <div className="text-xs text-slate-500">
                                {String(order.appointment_date).split('T')[0]}
                              </div>
                            </td>

                            {/* Fee & Payment Status */}
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-slate-900">₹{order.amount_charged}</div>
                              <div className="mt-[3px]">
                                <span className={"text-[11px] font-bold py-0.5 px-1.5 rounded-xl" + " " + (order.payment_status === 'PAID' ? "bg-green-100" : "bg-amber-100") + " " + (order.payment_status === 'PAID' ? "text-green-800" : "text-amber-800")}>
                                  {order.payment_status}
                                </span>
                              </div>
                            </td>

                            {/* Test Workflow Status */}
                            <td className="py-3 px-3.5">
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${statusBadge.cls}`}>
                                {statusBadge.label}
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-3.5 text-right">
                              <div className="flex gap-1.5 justify-end items-center flex-wrap">
                                {/* Collect fee if unpaid */}
                                {order.payment_status === 'UNPAID' && <LightButton variant="primary" size="small" onClick={() => setPayLabOrder(order)}>
                                    Collect Fee
                                  </LightButton>}

                                {/* Progress status */}
                                {order.test_status !== 'COMPLETED' && order.test_status !== 'CANCELLED' && <LightButton variant="secondary" size="small" onClick={() => setStatusLabOrder(order)}>
                                    🔄 Status
                                  </LightButton>}

                                {/* Upload Report */}
                                {order.test_status !== 'COMPLETED' && order.test_status !== 'CANCELLED' && <LightButton variant="primary" size="small" onClick={() => setUploadLabOrder(order)}>
                                    📤 Upload Report
                                  </LightButton>}

                                {/* View Report if Completed */}
                                {order.test_status === 'COMPLETED' && order.report_id && <LightButton variant="primary" size="small" onClick={() => setViewLabReportId(order.report_id)}>
                                    📄 View Report
                                  </LightButton>}
                              </div>
                            </td>
                          </tr>;
                })}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </>}

        {/* TAB 3: PHARMACY & DISPENSING COUNTER */}
        {activeTab === 'pharmacy' && <>
            {/* Non-Pharmacist Staff Access Warning */}
            {user && user.isPharmacist === false && <div className="py-4 px-5 bg-red-50 border border-red-200 rounded-xl text-red-800 mb-5">
                <div className="font-bold text-sm mb-1">🔒 Pharmacy Management Access Restricted</div>
                <div className="text-xs">
                  Your staff account designation ({user.designationTitle || user.staffType || 'Staff'}) does not have permission to manage the hospital pharmacy. Only staff members with the <strong>PHARMACIST</strong> designation have operational access to dispensing, inventory, and pharmacy billing.
                </div>
              </div>}

            {/* Sub-Navigation Tabs */}
            <div className="flex gap-2 border-b-2 border-slate-200 pb-0.5 flex-wrap">
              <button onClick={() => setPharmacySubTab('dashboard')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'dashboard' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <DashboardIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Pharmacy Dashboard</span>
              </button>
              <button onClick={() => setPharmacySubTab('transactions')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'transactions' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <BillingIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Transaction History</span>
              </button>
              <button onClick={() => setPharmacySubTab('queue')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'queue' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <QueueIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Doctor Prescriptions Queue ({prescriptions.length})</span>
              </button>
              <button onClick={() => setPharmacySubTab('bills')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'bills' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <BillingIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Pharmacy Bills & Receipts ({pharmacyBills.length})</span>
              </button>
              <button onClick={() => setPharmacySubTab('inventory')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'inventory' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <PillIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Medicine Stock & Batches ({pharmacyMedicines.length})</span>
              </button>
              <button onClick={() => setPharmacySubTab('refunds')} className={"py-2 px-3.5 rounded-t-md border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'refunds' ? "bg-primary text-white" : "bg-transparent text-slate-600 hover:text-slate-900")}>
                <QueueIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Refund Records ({pharmacyRefunds.length})</span>
              </button>
            </div>

            {/* SubTab 0: Pharmacy Dashboard */}
            {pharmacySubTab === 'dashboard' && <div className="flex flex-col gap-5 mt-4">
                <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Total Prescriptions</span>
                    <div className="text-3xl font-extrabold text-primary mt-1">
                      {loadingPharmDashboard ? '...' : pharmacyDashboard?.summary?.totalPrescriptions ?? 0}
                    </div>
                    <span className="text-xs text-primary">Doctor prescriptions</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Pending Dispensing</span>
                    <div className="text-3xl font-extrabold text-amber-600 mt-1">
                      {loadingPharmDashboard ? '...' : pharmacyDashboard?.summary?.pendingDispensing ?? 0}
                    </div>
                    <span className="text-xs text-amber-600">Awaiting dispensing</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Completed Bills</span>
                    <div className="text-3xl font-extrabold text-green-600 mt-1">
                      {loadingPharmDashboard ? '...' : pharmacyDashboard?.summary?.completedBills ?? 0}
                    </div>
                    <span className="text-xs text-green-600">Dispensed & collected</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Pending Payments</span>
                    <div className="text-3xl font-extrabold text-orange-600 mt-1">
                      {loadingPharmDashboard ? '...' : pharmacyDashboard?.summary?.pendingPayments ?? 0}
                    </div>
                    <span className="text-xs text-orange-600">Unpaid bills</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Low-Stock Alerts</span>
                    <div className="text-3xl font-extrabold text-red-600 mt-1">
                      {loadingPharmDashboard ? '...' : pharmacyDashboard?.summary?.lowStockMedicines ?? 0}
                    </div>
                    <span className="text-xs text-red-600">Below reorder level</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
                    <span className="text-xs text-slate-500 font-semibold uppercase">Total Revenue</span>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1">
                      ₹{loadingPharmDashboard ? '...' : Number(pharmacyDashboard?.summary?.totalRevenue || 0).toFixed(2)}
                    </div>
                    <span className="text-xs text-green-600">Fulfilled collections</span>
                  </div>
                </div>

                {/* Dashboard tables: Low stock & recent activity */}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] gap-5">
                  <AppCard title="⚠️ Low-Stock Reorder Alerts" subtitle="Medicines with stock at or below minimum threshold">
                    {loadingPharmDashboard ? <div className="p-[30px] text-center text-slate-500">Loading stock levels...</div> : pharmacyDashboard?.lowStockList?.length === 0 ? <div className="p-[30px] text-center text-green-600 text-sm">
                        ✓ All medicines currently maintain adequate inventory stock.
                      </div> : <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-2.5 px-3">Medicine</th>
                              <th className="py-2.5 px-3">Dosage Form</th>
                              <th className="py-2.5 px-3">Available</th>
                              <th className="py-2.5 px-3">Reorder Level</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pharmacyDashboard?.lowStockList?.map(m => <tr key={m.id} className="border-b border-slate-100">
                                <td className="py-2.5 px-3 font-bold text-slate-900">{m.brand_name}</td>
                                <td className="py-2.5 px-3 text-slate-500">{m.dosage_form}</td>
                                <td className="py-2.5 px-3 font-extrabold text-red-600">{m.total_stock} units</td>
                                <td className="py-2.5 px-3 text-slate-500">{m.reorder_level} units</td>
                              </tr>)}
                          </tbody>
                        </table>
                      </div>}
                  </AppCard>

                  <AppCard title="⚡ Recent Dispensed Bills" subtitle="Latest fulfilled pharmacy transactions">
                    {loadingPharmDashboard ? <div className="p-[30px] text-center text-slate-500">Loading recent transactions...</div> : pharmacyDashboard?.recentTransactions?.length === 0 ? <div className="p-[30px] text-center text-slate-500 text-sm">
                        No recent completed pharmacy transactions recorded.
                      </div> : <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-2.5 px-3">Bill #</th>
                              <th className="py-2.5 px-3">Patient</th>
                              <th className="py-2.5 px-3">Amount</th>
                              <th className="py-2.5 px-3">Dispenser</th>
                              <th className="py-2.5 px-3 text-center">Receipt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pharmacyDashboard?.recentTransactions?.map(tx => <tr key={tx.bill_id} className="border-b border-slate-100">
                                <td className="py-2.5 px-3 font-bold text-primary">{tx.bill_number}</td>
                                <td className="py-2.5 px-3">{tx.patient_name}</td>
                                <td className="py-2.5 px-3 font-extrabold">₹{Number(tx.net_amount).toFixed(2)}</td>
                                <td className="py-2.5 px-3 text-slate-500">{tx.dispensed_by_name}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button onClick={() => setViewBillId(tx.bill_id)} className="py-1 px-2.5 text-xs rounded border border-slate-300 bg-white text-primary cursor-pointer font-semibold">
                                    View
                                  </button>
                                </td>
                              </tr>)}
                          </tbody>
                        </table>
                      </div>}
                  </AppCard>
                </div>
              </div>}

            {/* SubTab 0.5: Pharmacy Transaction History */}
            {pharmacySubTab === 'transactions' && <div className="flex flex-col gap-5 mt-4">
                <AppCard className="py-4 px-5">
                  <form onSubmit={e => {
              e.preventDefault();
              setPharmTxPage(1);
              loadPharmacyTransactions();
            }} className="flex gap-3 flex-wrap items-center">
                    <div className="flex-[2] min-w-60">
                      <input type="text" placeholder="Search by Bill #, Patient name, UHID, Rx #, Medicine..." value={pharmTxSearch} onChange={e => setPharmTxSearch(e.target.value)} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                    </div>

                    <div className="min-w-[130px]">
                      <input type="date" value={pharmTxStartDate} onChange={e => {
                  setPharmTxStartDate(e.target.value);
                  setPharmTxPage(1);
                }} title="Start Date" className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                    </div>

                    <div className="min-w-[130px]">
                      <input type="date" value={pharmTxEndDate} onChange={e => {
                  setPharmTxEndDate(e.target.value);
                  setPharmTxPage(1);
                }} title="End Date" className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                    </div>

                    <div className="min-w-35">
                      <select value={pharmTxPaymentStatus} onChange={e => {
                  setPharmTxPaymentStatus(e.target.value);
                  setPharmTxPage(1);
                }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs bg-white">
                        <option value="ALL">All Payments</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="PENDING">Pending</option>
                        <option value="REFUNDED">Refunded</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>

                    <div className="min-w-35">
                      <select value={pharmTxDispensingStatus} onChange={e => {
                  setPharmTxDispensingStatus(e.target.value);
                  setPharmTxPage(1);
                }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs bg-white">
                        <option value="ALL">All Dispensing</option>
                        <option value="DISPENSED">Dispensed</option>
                        <option value="PENDING">Pending Dispensing</option>
                      </select>
                    </div>

                    <button type="submit" className="py-[9px] px-[18px] bg-primary text-white border-0 rounded-md text-sm font-semibold cursor-pointer">
                      Search
                    </button>

                    <button type="button" onClick={() => {
                setPharmTxSearch('');
                setPharmTxStartDate('');
                setPharmTxEndDate('');
                setPharmTxPaymentStatus('ALL');
                setPharmTxDispensingStatus('ALL');
                setPharmTxPage(1);
                loadPharmacyTransactions();
              }} className="py-[9px] px-3.5 bg-slate-100 text-slate-600 border border-slate-300 rounded-md text-sm cursor-pointer">
                      Reset
                    </button>
                  </form>
                </AppCard>

                <AppCard title={`Pharmacy Transactions (${pharmTxPagination.total})`} subtitle="Complete itemized transaction history of dispensed medicines">
                  {loadingPharmTransactions ? <div className="p-10 text-center text-slate-500">Loading transaction records...</div> : pharmacyTransactions.length === 0 ? <div className="p-10 text-center text-slate-500">
                      No pharmacy transactions found matching the specified search criteria.
                    </div> : <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <th className="py-3 px-3.5">Bill #</th>
                            <th className="py-3 px-3.5">Rx #</th>
                            <th className="py-3 px-3.5">Patient</th>
                            <th className="py-3 px-3.5">Doctor</th>
                            <th className="py-3 px-3.5">Medicine</th>
                            <th className="py-3 px-3.5">Qty</th>
                            <th className="py-3 px-3.5">Unit Price</th>
                            <th className="py-3 px-3.5">Total</th>
                            <th className="py-3 px-3.5">Payment</th>
                            <th className="py-3 px-3.5">Dispensing</th>
                            <th className="py-3 px-3.5">Date</th>
                            <th className="py-3 px-3.5 text-center">Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pharmacyTransactions.map(tx => <tr key={tx.transaction_item_id} className="border-b border-slate-100">
                              <td className="py-3 px-3.5 font-bold text-primary">{tx.bill_number}</td>
                              <td className="py-3 px-3.5 text-slate-500 text-xs">{tx.prescription_number}</td>
                              <td className="py-3 px-3.5">
                                <div className="font-semibold text-slate-900">{tx.patient_name}</div>
                                <div className="text-[11px] text-slate-500">{tx.patient_uhid}</div>
                              </td>
                              <td className="py-3 px-3.5 text-slate-600">{tx.doctor_name}</td>
                              <td className="py-3 px-3.5">
                                <div className="font-semibold text-slate-900">{tx.medicine_name}</div>
                                <div className="text-[11px] text-slate-500">{tx.dosage_form} • {tx.strength}</div>
                              </td>
                              <td className="py-3 px-3.5 font-bold">{tx.quantity}</td>
                              <td className="py-3 px-3.5">₹{Number(tx.unit_price).toFixed(2)}</td>
                              <td className="py-3 px-3.5 font-extrabold text-slate-900">₹{Number(tx.item_total_amount).toFixed(2)}</td>
                              <td className="py-3 px-3.5">
                                <div className="mb-1"><StatusBadge status={tx.payment_status} /></div>
                                <span className="text-[11px] text-slate-500">{tx.payment_method}</span>
                              </td>
                              <td className="py-3 px-3.5">
                                <span className={"inline-block py-0.5 px-2 rounded-xl text-[11px] font-bold mb-1" + " " + (tx.dispensing_status === 'DISPENSED' ? "bg-green-100" : "bg-amber-100") + " " + (tx.dispensing_status === 'DISPENSED' ? "text-green-800" : "text-amber-800")}>
                                  {tx.dispensing_status}
                                </span>
                                <div className="text-[11px] text-slate-500">{tx.dispensing_staff_name}</div>
                              </td>
                              <td className="py-3 px-3.5 text-xs text-slate-500">
                                {tx.transaction_date ? String(tx.transaction_date).replace('T', ' ').slice(0, 16) : 'N/A'}
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                <button onClick={() => setViewBillId(tx.bill_id)} className="py-1 px-2.5 text-xs rounded border border-slate-300 bg-white text-primary cursor-pointer font-semibold">
                                  Receipt
                                </button>
                              </td>
                            </tr>)}
                        </tbody>
                      </table>
                    </div>}

                  {pharmTxPagination.totalPages > 1 && <div className="flex justify-between items-center mt-5 pt-3 border-t border-slate-200">
                      <span className="text-xs text-slate-500">
                        Page {pharmTxPage} of {pharmTxPagination.totalPages} ({pharmTxPagination.total} items)
                      </span>
                      <div className="flex gap-2">
                        <button disabled={pharmTxPage <= 1} onClick={() => setPharmTxPage(p => Math.max(1, p - 1))} className={"py-1.5 px-3 rounded-md border border-slate-300 text-xs" + " " + (pharmTxPage <= 1 ? "bg-slate-100" : "bg-white") + " " + (pharmTxPage <= 1 ? "cursor-not-allowed" : "cursor-pointer")}>
                          Previous
                        </button>
                        <button disabled={pharmTxPage >= pharmTxPagination.totalPages} onClick={() => setPharmTxPage(p => Math.min(pharmTxPagination.totalPages, p + 1))} className={"py-1.5 px-3 rounded-md border border-slate-300 text-xs" + " " + (pharmTxPage >= pharmTxPagination.totalPages ? "bg-slate-100" : "bg-white") + " " + (pharmTxPage >= pharmTxPagination.totalPages ? "cursor-not-allowed" : "cursor-pointer")}>
                          Next
                        </button>
                      </div>
                    </div>}
                </AppCard>
              </div>}

            {/* SubTab 5: Refund Records */}
            {pharmacySubTab === 'refunds' && <div className="mt-4">
                <AppCard title={`Hospital Pharmacy Refunds (${pharmacyRefunds.length})`} subtitle="Audit log of authorized medicine refunds and adjustments">
                  {loadingPharmRefunds ? <div className="p-10 text-center text-slate-500">Loading refunds...</div> : pharmacyRefunds.length === 0 ? <div className="p-10 text-center text-slate-500 text-sm">
                      No pharmacy refund records found for this hospital.
                    </div> : <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <th className="py-3 px-3.5">Refund ID</th>
                            <th className="py-3 px-3.5">Bill #</th>
                            <th className="py-3 px-3.5">Patient</th>
                            <th className="py-3 px-3.5">Medicine</th>
                            <th className="py-3 px-3.5">Qty Refunded</th>
                            <th className="py-3 px-3.5">Refund Amount</th>
                            <th className="py-3 px-3.5">Status</th>
                            <th className="py-3 px-3.5">Reason</th>
                            <th className="py-3 px-3.5">Authorized By</th>
                            <th className="py-3 px-3.5">Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pharmacyRefunds.map(rf => <tr key={rf.id} className="border-b border-slate-100">
                              <td className="py-3 px-3.5 font-bold text-red-600">#{rf.id}</td>
                              <td className="py-3 px-3.5 font-bold text-primary">{rf.bill_number}</td>
                              <td className="py-3 px-3.5">
                                <div className="font-semibold">{rf.patient_name}</div>
                                <div className="text-[11px] text-slate-500">{rf.patient_uhid}</div>
                              </td>
                              <td className="py-3 px-3.5 font-semibold">{rf.medicine_name}</td>
                              <td className="py-3 px-3.5 font-bold">{rf.quantity}</td>
                              <td className="py-3 px-3.5 font-extrabold text-red-600">₹{Number(rf.refund_amount).toFixed(2)}</td>
                              <td className="py-3 px-3.5">
                                <span className="text-[11px] font-bold py-0.5 px-2 rounded bg-red-100 text-red-800">
                                  {rf.refund_status}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 text-slate-600">{rf.reason || 'N/A'}</td>
                              <td className="py-3 px-3.5 text-slate-500">{rf.refunded_by_name || 'Admin'}</td>
                              <td className="py-3 px-3.5 text-xs text-slate-500">
                                {rf.refunded_at ? String(rf.refunded_at).replace('T', ' ').slice(0, 16) : 'N/A'}
                              </td>
                            </tr>)}
                        </tbody>
                      </table>
                    </div>}
                </AppCard>
              </div>}

            {/* SubTab 1: Prescriptions Queue */}
            {pharmacySubTab === 'queue' && <AppCard title="Prescription Dispensing Queue" subtitle="Prescriptions generated by doctors during consultations awaiting medicine dispensing and billing">
                <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
                  <div className="flex gap-2">
                    {['ALL', 'PENDING_BILLING', 'BILLED'].map(st => <button key={st} onClick={() => setRxStatusFilter(st)} className={"py-1.5 px-3.5 rounded-full border border-slate-200 font-semibold text-xs cursor-pointer" + " " + (rxStatusFilter === st ? "border-primary" : "border-slate-300") + " " + (rxStatusFilter === st ? "bg-sky-100" : "bg-white") + " " + (rxStatusFilter === st ? "text-primary" : "text-slate-600")}>
                        {st.replace('_', ' ')}
                      </button>)}
                  </div>

                  <form onSubmit={e => {
              e.preventDefault();
              loadPrescriptions();
            }} className="flex gap-2">
                    <input type="text" placeholder="Search patient, UHID, doctor..." value={rxSearch} onChange={e => setRxSearch(e.target.value)} className="py-2 px-3 border border-slate-300 rounded-md text-xs w-65" />
                    <button type="submit" className="py-2 px-3.5 bg-primary text-white border-0 rounded-md font-semibold text-xs cursor-pointer">
                      Search
                    </button>
                  </form>
                </div>

                {pharmacyLoading ? <div className="p-10 text-center text-slate-500">Loading prescriptions...</div> : prescriptions.length === 0 ? <div className="p-10 text-center text-slate-500">
                    No prescriptions found matching the filter criteria.
                  </div> : <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full border-collapse text-xs text-left">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-3 px-4 font-semibold">Prescription #</th>
                          <th className="py-3 px-4 font-semibold">Date & Time</th>
                          <th className="py-3 px-4 font-semibold">Patient Info</th>
                          <th className="py-3 px-4 font-semibold">Prescribing Doctor</th>
                          <th className="py-3 px-4 font-semibold text-center">Medicines</th>
                          <th className="py-3 px-4 font-semibold">Billing Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prescriptions.map(rx => {
                  const isBilled = rx.status === 'BILLED';
                  return <tr key={rx.id} className="border-b border-slate-100">
                              <td className="py-3 px-4 font-bold text-slate-900">
                                #{rx.id}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {rx.created_at ? new Date(rx.created_at).toLocaleString() : '—'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{rx.patient_name}</div>
                                <div className="text-xs text-slate-500">
                                  UHID: <span className="text-primary font-semibold">{rx.patient_uhid}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{rx.doctor_name}</div>
                                <div className="text-xs text-slate-500">{rx.doctor_specialization || 'Consultant'}</div>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className="inline-block py-[3px] px-2 rounded-xl bg-slate-100 font-semibold text-slate-700">
                                  {rx.item_count || rx.items?.length || 1} items
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className={"inline-block py-1 px-2.5 rounded-xl text-[11px] font-bold" + " " + (isBilled ? "bg-green-100" : "bg-amber-100") + " " + (isBilled ? "text-green-800" : "text-amber-800")}>
                                  {isBilled ? '✓ BILLED & PROCESSED' : '⏳ AWAITING DISPENSE'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {!isBilled ? <LightButton variant="primary" size="small" onClick={() => setDispensePrescriptionId(rx.id)}>
                                    💊 Dispense & Bill
                                  </LightButton> : <span className="text-xs text-slate-500 italic">
                                    Already Billed
                                  </span>}
                              </td>
                            </tr>;
                })}
                      </tbody>
                    </table>
                  </div>}
              </AppCard>}

            {/* SubTab 2: Pharmacy Bills */}
            {pharmacySubTab === 'bills' && <AppCard title="Pharmacy Invoices & Dispensing Receipts" subtitle="All generated pharmacy bills, counter payments, and stock dispensing records">
                <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
                  <div className="flex gap-2">
                    {['ALL', 'COMPLETED', 'PENDING'].map(st => <button key={st} onClick={() => setBillStatusFilter(st)} className={"py-1.5 px-3.5 rounded-full border border-slate-200 font-semibold text-xs cursor-pointer" + " " + (billStatusFilter === st ? "border-primary" : "border-slate-300") + " " + (billStatusFilter === st ? "bg-sky-100" : "bg-white") + " " + (billStatusFilter === st ? "text-primary" : "text-slate-600")}>
                        {st}
                      </button>)}
                  </div>

                  <form onSubmit={e => {
              e.preventDefault();
              loadPharmacyBills();
            }} className="flex gap-2">
                    <input type="text" placeholder="Search bill #, patient, UHID..." value={billSearch} onChange={e => setBillSearch(e.target.value)} className="py-2 px-3 border border-slate-300 rounded-md text-xs w-65" />
                    <button type="submit" className="py-2 px-3.5 bg-primary text-white border-0 rounded-md font-semibold text-xs cursor-pointer">
                      Search
                    </button>
                  </form>
                </div>

                {pharmacyLoading ? <div className="p-10 text-center text-slate-500">Loading pharmacy bills...</div> : pharmacyBills.length === 0 ? <div className="p-10 text-center text-slate-500">
                    No pharmacy bills found matching the filter criteria.
                  </div> : <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full border-collapse text-xs text-left">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-3 px-4 font-semibold">Bill Number</th>
                          <th className="py-3 px-4 font-semibold">Date</th>
                          <th className="py-3 px-4 font-semibold">Patient (UHID)</th>
                          <th className="py-3 px-4 font-semibold text-right">Net Amount</th>
                          <th className="py-3 px-4 font-semibold">Payment</th>
                          <th className="py-3 px-4 font-semibold">Dispensing</th>
                          <th className="py-3 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pharmacyBills.map(bill => {
                  const isPaid = bill.payment_status === 'COMPLETED';
                  const isDispensed = !!bill.dispensed_at;
                  return <tr key={bill.id} className="border-b border-slate-100">
                              <td className="py-3 px-4 font-bold text-slate-900">
                                {bill.bill_number}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {bill.created_at ? new Date(bill.created_at).toLocaleDateString() : '—'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{bill.patient_name}</div>
                                <div className="text-xs text-slate-500">UHID: {bill.patient_uhid}</div>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-primary">
                                ₹{Number(bill.net_amount).toFixed(2)}
                              </td>
                              <td className="py-3 px-4">
                                <span className={"inline-block py-1 px-2.5 rounded-xl text-[11px] font-bold" + " " + (isPaid ? "bg-green-100" : "bg-amber-100") + " " + (isPaid ? "text-green-800" : "text-amber-800")}>
                                  {bill.payment_status} ({bill.payment_method || 'PENDING'})
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className={"inline-block py-1 px-2.5 rounded-xl text-[11px] font-bold" + " " + (isDispensed ? "bg-indigo-100" : "bg-slate-100") + " " + (isDispensed ? "text-indigo-800" : "text-slate-500")}>
                                  {isDispensed ? '✓ DISPENSED' : '⏳ PENDING'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <LightButton variant="secondary" size="small" onClick={() => setViewBillId(bill.id)}>
                                    📄 Receipt
                                  </LightButton>
                                  {!isPaid && <LightButton variant="primary" size="small" onClick={() => setPayBill(bill)}>
                                      💵 Pay
                                    </LightButton>}
                                </div>
                              </td>
                            </tr>;
                })}
                      </tbody>
                    </table>
                  </div>}
              </AppCard>}

            {/* SubTab 3: Inventory Stock */}
            {pharmacySubTab === 'inventory' && <AppCard title="Hospital Medicine Inventory & Batch Stock" subtitle="Real-time stock availability, batch quantities, unit prices, and expiry tracking">
                <div className="flex justify-between items-center mb-5">
                  <form onSubmit={e => {
              e.preventDefault();
              loadPharmacyMedicines();
            }} className="flex gap-2">
                    <input type="text" placeholder="Search medicine, generic, manufacturer..." value={medicineSearch} onChange={e => setMedicineSearch(e.target.value)} className="py-2 px-3 border border-slate-300 rounded-md text-xs w-75" />
                    <button type="submit" className="py-2 px-3.5 bg-primary text-white border-0 rounded-md font-semibold text-xs cursor-pointer">
                      Search
                    </button>
                  </form>
                </div>

                {pharmacyLoading ? <div className="p-10 text-center text-slate-500">Loading inventory...</div> : pharmacyMedicines.length === 0 ? <div className="p-10 text-center text-slate-500">
                    No medicines found in the hospital inventory.
                  </div> : <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full border-collapse text-xs text-left">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-3 px-4 font-semibold">Medicine Name</th>
                          <th className="py-3 px-4 font-semibold">Generic & Strength</th>
                          <th className="py-3 px-4 font-semibold">Category</th>
                          <th className="py-3 px-4 font-semibold">Manufacturer</th>
                          <th className="py-3 px-4 font-semibold text-right">Unit Price</th>
                          <th className="py-3 px-4 font-semibold text-center">Available Stock</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pharmacyMedicines.map(med => {
                  const stock = Number(med.quantity_in_stock || 0);
                  const isLow = stock <= (med.reorder_level || 10);
                  return <tr key={med.id} className="border-b border-slate-100">
                              <td className="py-3 px-4 font-bold text-slate-900">
                                {med.brand_name}
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-slate-700">{med.generic_name}</div>
                                <div className="text-[11px] text-slate-500">{med.strength}</div>
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                {med.category_name || 'General'}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {med.manufacturer || '—'}
                              </td>
                              <td className="py-3 px-4 text-right font-semibold text-slate-900">
                                ₹{Number(med.unit_price).toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className={"inline-block py-1 px-2.5 rounded-xl font-bold text-xs" + " " + (stock === 0 ? "bg-red-100" : isLow ? "bg-amber-100" : "bg-green-100") + " " + (stock === 0 ? "text-red-800" : isLow ? "text-amber-800" : "text-green-800")}>
                                  {stock} units
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <StatusBadge status={med.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE'} variant={med.status === 'ACTIVE' ? 'active' : 'inactive'} />
                              </td>
                            </tr>;
                })}
                      </tbody>
                    </table>
                  </div>}
              </AppCard>}
          </>}

        {/* IPD ADMISSIONS DESK TAB */}
        {activeTab === 'admissions' && <div className="flex flex-col gap-5">
            {/* Header & Quick Action */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 m-0">
                  🏥 Inpatient (IPD) Admissions Desk
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Register inpatient admissions, track current bed occupancy, and process patient discharge
                </p>
              </div>

              <button onClick={() => setShowCreateAdmissionModal(true)} className="inline-flex items-center gap-2 bg-primary text-white border-0 rounded-lg py-2.5 px-[18px] text-sm font-semibold cursor-pointer shadow-sm">
                ➕ New IPD Admission
              </button>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <span className="text-[11px] text-slate-500 font-bold uppercase">
                  Currently Inpatient
                </span>
                <div className="text-3xl font-extrabold text-primary mt-1">
                  {admissions.filter(a => a.status === 'ADMITTED').length}
                </div>
                <span className="text-xs text-primary">Occupying hospital beds</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <span className="text-[11px] text-slate-500 font-bold uppercase">
                  Discharged
                </span>
                <div className="text-3xl font-extrabold text-green-600 mt-1">
                  {admissions.filter(a => a.status === 'DISCHARGED').length}
                </div>
                <span className="text-xs text-green-600">Completed stays</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <span className="text-[11px] text-slate-500 font-bold uppercase">
                  Total Inpatients (Loaded)
                </span>
                <div className="text-3xl font-extrabold text-purple-600 mt-1">
                  {admissions.length}
                </div>
                <span className="text-xs text-purple-600">Admissions in view</span>
              </div>
            </div>

            {/* Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl py-4 px-5 flex flex-col gap-3">
              <div className="flex gap-3 flex-wrap items-center justify-between">
                {/* Status Pills */}
                <div className="flex gap-2 flex-wrap">
                  {['ALL', 'ADMITTED', 'DISCHARGED'].map(st => <button key={st} onClick={() => setAdmissionStatusFilter(st)} className={"py-1.5 px-3.5 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (admissionStatusFilter === st ? "border-primary" : "border-slate-300") + " " + (admissionStatusFilter === st ? "bg-sky-100" : "bg-white") + " " + (admissionStatusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (admissionStatusFilter === st ? "font-bold" : "font-medium")}>
                      {st === 'ALL' ? 'All Queue' : st === 'ADMITTED' ? '🏥 Active Admitted' : '🏁 Discharged'}
                    </button>)}
                </div>

                {/* Date & Search */}
                <div className="flex gap-2 flex-wrap items-center">
                  <input type="date" value={admissionDateFrom} onChange={e => setAdmissionDateFrom(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs" />
                  <span className="text-slate-500 text-xs">to</span>
                  <input type="date" value={admissionDateTo} onChange={e => setAdmissionDateTo(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs" />

                  <form onSubmit={e => {
                e.preventDefault();
                loadAdmissions();
              }} className="flex gap-1.5">
                    <input type="text" placeholder="Search patient / UHID / Adm #..." value={admissionSearch} onChange={e => setAdmissionSearch(e.target.value)} className="py-1.5 px-3 rounded-md border border-slate-300 text-xs min-w-50" />
                    <button type="submit" className="py-1.5 px-3 rounded-md border border-slate-300 bg-slate-50 text-slate-700 text-xs cursor-pointer">
                      Search
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {admissionsLoading ? <div className="p-10 text-center text-slate-500">
                  Loading inpatient admissions...
                </div> : admissions.length === 0 ? <div className="py-12 px-6 text-center text-slate-500">
                  <div className="text-3xl mb-2">🏥</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No admissions in queue
                  </div>
                  <div className="text-xs">
                    No inpatient admission records found matching current criteria.
                  </div>
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                        <th className="py-3 px-3.5">Admission #</th>
                        <th className="py-3 px-3.5">Patient</th>
                        <th className="py-3 px-3.5">Doctor & Department</th>
                        <th className="py-3 px-3.5">Ward & Bed</th>
                        <th className="py-3 px-3.5">Admission Date</th>
                        <th className="py-3 px-3.5">Status</th>
                        <th className="py-3 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {admissions.map(adm => <tr key={adm.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                          <td className="py-3 px-3.5">
                            <span className="font-mono text-xs font-bold bg-blue-50 text-blue-700 py-[3px] px-2 rounded-md border border-blue-200">
                              {adm.admission_number}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {adm.admission_type}
                            </div>
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">{adm.patient_name}</div>
                            <div className="text-xs text-primary font-mono">
                              {adm.patient_uhid}
                            </div>
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-700">{adm.doctor_name}</div>
                            <div className="text-xs text-slate-500">
                              {adm.department_name || adm.doctor_specialization || 'Inpatient Services'}
                            </div>
                          </td>

                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">
                              {adm.ward_name || <span className="text-slate-400">Unassigned</span>}
                            </div>
                            <div className="text-xs text-emerald-600 font-medium">
                              {adm.bed_number ? `Bed #${adm.bed_number}` : 'No bed allocated'}
                            </div>
                          </td>

                          <td className="py-3 px-3.5 text-slate-700">
                            <div>{new Date(adm.admission_date).toLocaleDateString()}</div>
                            <div className="text-[11px] text-slate-500">
                              {new Date(adm.admission_date).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                            </div>
                          </td>

                          <td className="py-3 px-3.5">
                            <span className={"inline-block py-[3px] px-2.5 rounded-full text-xs font-bold" + " " + (adm.status === 'ADMITTED' ? "bg-emerald-50" : "bg-slate-100") + " " + (adm.status === 'ADMITTED' ? "text-emerald-700" : "text-slate-600") + " " + (adm.status === 'ADMITTED' ? "border border-emerald-200" : "border border-slate-300")}>
                              {adm.status === 'ADMITTED' ? '🏥 ADMITTED' : `🏁 ${adm.status}`}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-right">
                            <div className="inline-flex gap-2 items-center">
                              <button title="View Inpatient Admission Details" onClick={() => setSelectedAdmissionId(adm.id)} className="py-[5px] px-2.5 rounded-md border border-slate-300 bg-white text-primary text-xs font-semibold cursor-pointer">
                                👁️ Details
                              </button>

                              {adm.status === 'ADMITTED' && !adm.bed_number && <button title="Allocate Bed to Patient" onClick={() => setAllocateBedTarget(adm)} className="py-[5px] px-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer">
                                  🛏️ Allocate Bed
                                </button>}

                              {adm.status === 'ADMITTED' && adm.bed_number && <button title="Transfer Patient to Another Bed" onClick={() => setTransferBedTarget(adm)} className="py-[5px] px-2.5 rounded-md border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold cursor-pointer">
                                  🔄 Transfer Bed
                                </button>}

                              {adm.status === 'ADMITTED' && <button title="Discharge Patient and Free Bed" onClick={() => setDischargeTarget(adm)} className="py-[5px] px-2.5 rounded-md border border-red-200 bg-red-50 text-red-600 text-xs font-semibold cursor-pointer">
                                  🏁 Discharge
                                </button>}
                            </div>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </div>
          </div>}

        {/* ========================================================================= */}
        {/* TAB 5: CONSULTATION BILLING DESK (Task 18)                                */}
        {/* ========================================================================= */}
        {activeTab === 'billing' && <div className="flex flex-col gap-5">
            {/* Header & Controls */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 flex justify-between items-center flex-wrap gap-4">
              <div>
                <h2 className="m-0 text-lg font-extrabold text-slate-900">
                  💳 Outpatient Consultation Billing &amp; Cash Desk
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Collect consultation fees, confirm cash receipts, and generate patient bills.
                </p>
              </div>
              <LightButton onClick={loadBillingBills} disabled={billingLoading}>
                🔄 Refresh Billing
              </LightButton>
            </div>

            {/* Filter Bar */}
            <div className="bg-white py-4 px-5 rounded-xl border border-slate-200 flex gap-3.5 flex-wrap items-center">
              <div className="flex-[1_1_240px]">
                <input type="text" placeholder="Search by Bill #, Patient name, UHID, or Doctor..." value={billingSearch} onChange={e => setBillingSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadBillingBills()} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              <div>
                <select value={billingStatusFilter} onChange={e => setBillingStatusFilter(e.target.value)} className="py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="ALL">All Payment Statuses</option>
                  <option value="PENDING">PENDING (Cash Awaiting)</option>
                  <option value="COMPLETED">COMPLETED (Paid)</option>
                </select>
              </div>

              <LightButton onClick={loadBillingBills} disabled={billingLoading}>
                Search
              </LightButton>
            </div>

            {/* Bills Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {billingLoading ? <div className="p-10 text-center text-slate-500">Loading consultation bills...</div> : billingBills.length === 0 ? <div className="p-10 text-center text-slate-500">No consultation bills found.</div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">Bill #</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Doctor</th>
                        <th className="py-3 px-4">Appointment</th>
                        <th className="py-3 px-4 text-right">Fee</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {billingBills.map(b => <tr key={b.id} className="border-b border-slate-100">
                          <td className="py-3 px-4 font-bold text-slate-900">{b.bill_number}</td>
                          <td className="py-3 px-4 text-slate-500">{b.bill_date ? String(b.bill_date).split('T')[0] : 'N/A'}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{b.patient_first_name} {b.patient_last_name}</div>
                            <div className="text-[11px] text-slate-500">UHID: {b.patient_uhid}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{b.doctor_name}</div>
                            <div className="text-[11px] text-slate-500">{b.department_name || b.doctor_specialization}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs text-slate-800">Token #{b.token_number}</div>
                            <div className="text-[11px] text-slate-500">{b.appointment_time}</div>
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
                            <div className="flex gap-2 justify-center">
                              <button onClick={() => setBillingViewBill(b)} className="py-[5px] px-2.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-900 cursor-pointer">
                                👁️ Receipt
                              </button>
                              {b.payment_status === 'PENDING' && <button onClick={() => {
                        setBillingConfirmTarget(b);
                        setBillingConfirmRef('');
                        setBillingConfirmError(null);
                      }} className="py-[5px] px-2.5 rounded-md border-0 bg-green-600 text-xs font-bold text-white cursor-pointer">
                                  💰 Confirm Cash
                                </button>}
                            </div>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </div>
          </div>}

        {/* Change Password Card */}
        <ChangePasswordCard mustChange={user?.mustChangePassword} onChangePassword={changePassword} />
      </main>
      </div>

      {/* Walk-in Booking Modal */}
      <StaffBookAppointmentModal isOpen={isBookOpen} onClose={() => setIsBookOpen(false)} apiService={appointmentApi} onBooked={newApp => {
      setActionSuccess(`Walk-in appointment booked! Token #${newApp.tokenNumber} allocated on ${newApp.appointmentDate} at ${newApp.appointmentTime}.`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      {/* Collect Appointment Payment Modal */}
      <CollectPaymentModal isOpen={!!paymentTarget} onClose={() => setPaymentTarget(null)} appointment={paymentTarget} apiService={appointmentApi} onPaid={receipt => {
      setActionSuccess(`Payment received! Bill #${receipt.billNumber} marked as ${receipt.paymentStatus}.`);
      loadAppointments();
      setTimeout(() => setActionSuccess(null), 5000);
    }} />

      {/* Laboratory Modals */}
      <UploadLabReportModal isOpen={!!uploadLabOrder} onClose={() => setUploadLabOrder(null)} order={uploadLabOrder} laboratoryApi={laboratoryApi} onReportUploaded={() => {
      setActionSuccess(`Report successfully uploaded and test #${uploadLabOrder.id} marked as Completed.`);
      loadLabOrders();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <ViewLabReportModal isOpen={!!viewLabReportId} onClose={() => setViewLabReportId(null)} reportId={viewLabReportId} laboratoryApi={laboratoryApi} />

      <CollectLabPaymentModal isOpen={!!payLabOrder} onClose={() => setPayLabOrder(null)} order={payLabOrder} laboratoryApi={laboratoryApi} onPaymentSuccess={() => {
      setActionSuccess(`Investigation fee of ₹${payLabOrder.amount_charged} collected for Order #${payLabOrder.id}.`);
      loadLabOrders();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <UpdateLabStatusModal isOpen={!!statusLabOrder} onClose={() => setStatusLabOrder(null)} order={statusLabOrder} laboratoryApi={laboratoryApi} onStatusUpdated={() => {
      setActionSuccess(`Investigation order #${statusLabOrder.id} status updated successfully.`);
      loadLabOrders();
      setTimeout(() => setActionSuccess(null), 5000);
    }} />

      {/* Pharmacy Modals */}
      <DispensePrescriptionModal isOpen={!!dispensePrescriptionId} onClose={() => setDispensePrescriptionId(null)} prescriptionId={dispensePrescriptionId} pharmacyApi={pharmacyApi} onSuccess={newBill => {
      setActionSuccess(`Prescription dispensed! Bill #${newBill.bill_number} generated and stock decremented.`);
      loadPrescriptions();
      if (pharmacySubTab === 'bills') loadPharmacyBills();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <ViewPharmacyBillModal isOpen={!!viewBillId} onClose={() => setViewBillId(null)} billId={viewBillId} pharmacyApi={pharmacyApi} onDispensed={dispensedBill => {
      setActionSuccess(`Medicines for Bill #${dispensedBill.bill_number} dispensed successfully!`);
      loadPharmacyBills();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <CollectPharmacyPaymentModal isOpen={!!payBill} onClose={() => setPayBill(null)} bill={payBill} pharmacyApi={pharmacyApi} onPaymentSuccess={paidBill => {
      setActionSuccess(`Payment collected for Bill #${paidBill.bill_number}!`);
      loadPharmacyBills();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      {/* IPD Admission Modals */}
      <StaffViewAdmissionModal isOpen={!!selectedAdmissionId} onClose={() => setSelectedAdmissionId(null)} admissionId={selectedAdmissionId} admissionApi={admissionApi} onDischargeClick={adm => setDischargeTarget(adm)} />

      <StaffCreateAdmissionModal isOpen={showCreateAdmissionModal} onClose={() => setShowCreateAdmissionModal(false)} admissionApi={admissionApi} onSuccess={newAdmission => {
      setActionSuccess(`Patient successfully admitted to IPD (Admission #${newAdmission.admission_number}).`);
      loadAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <StaffDischargeModal isOpen={!!dischargeTarget} onClose={() => setDischargeTarget(null)} admission={dischargeTarget} admissionApi={admissionApi} onSuccess={discharged => {
      setActionSuccess(`Patient discharged successfully. Bed freed for admission #${discharged.admission_number}.`);
      loadAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <StaffAllocateBedModal isOpen={!!allocateBedTarget} onClose={() => setAllocateBedTarget(null)} admission={allocateBedTarget} apiUrl={apiUrl} token={token} onSuccess={msg => {
      setActionSuccess(msg);
      loadAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <StaffTransferBedModal isOpen={!!transferBedTarget} onClose={() => setTransferBedTarget(null)} admission={transferBedTarget} apiUrl={apiUrl} token={token} onSuccess={msg => {
      setActionSuccess(msg);
      loadAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      {/* Consultation Bill Receipt Modal */}
      {billingViewBill && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="m-0 text-base font-extrabold text-slate-900">🧾 Consultation Fee Receipt</h3>
              <button onClick={() => setBillingViewBill(null)} className="bg-transparent border-0 text-lg cursor-pointer text-slate-500">✕</button>
            </div>
            <div className="p-6">
              <div className="text-center border-b-2 border-slate-900 pb-3.5 mb-4">
                <h3 className="m-0 text-xl font-extrabold text-slate-900">{billingViewBill.hospital_name || 'Hospital Management System'}</h3>
                <div className="text-xs text-slate-500 mt-1">Official Outpatient Consultation Fee Receipt</div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs mb-4">
                <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-bold">PATIENT</div>
                  <div className="font-bold text-slate-900">{billingViewBill.patient_first_name} {billingViewBill.patient_last_name}</div>
                  <div className="text-slate-600">UHID: {billingViewBill.patient_uhid}</div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-bold">DOCTOR</div>
                  <div className="font-bold text-slate-900">{billingViewBill.doctor_name}</div>
                  <div className="text-slate-600">Token #{billingViewBill.token_number} ({billingViewBill.appointment_time})</div>
                </div>
              </div>
              <table className="w-full border-collapse text-xs mb-4">
                <tbody>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Bill Number:</td><td className="p-1.5 font-bold">{billingViewBill.bill_number}</td></tr>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Payment Method:</td><td className="p-1.5 font-semibold">{billingViewBill.payment_method}</td></tr>
                  <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Payment Status:</td><td className="p-1.5"><StatusBadge status={billingViewBill.payment_status} /></td></tr>
                  {billingViewBill.paid_at && <tr className="border-b border-slate-200"><td className="p-1.5 text-slate-500">Paid At:</td><td className="p-1.5 text-emerald-600 font-semibold">{new Date(billingViewBill.paid_at).toLocaleString()}</td></tr>}
                  {billingViewBill.received_by_name && <tr><td className="p-1.5 text-slate-500">Received By:</td><td className="p-1.5">{billingViewBill.received_by_name}</td></tr>}
                </tbody>
              </table>
              <div className="flex justify-between text-base font-extrabold bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-emerald-600">
                <span>Total Fee Paid:</span>
                <span>₹{parseFloat(billingViewBill.total_amount || 0).toFixed(2)}</span>
              </div>
            </div>
            <div className="py-3.5 px-6 border-t border-slate-200 flex justify-end gap-2.5 bg-slate-50">
              <button onClick={() => window.print()} className="py-[7px] px-4 rounded-md bg-primary text-white border-0 font-bold cursor-pointer">🖨️ Print</button>
              <button onClick={() => setBillingViewBill(null)} className="py-[7px] px-4 rounded-md bg-white border border-slate-300 text-slate-600 font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>}

      {/* Confirm Cash Modal */}
      {billingConfirmTarget && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-md overflow-hidden">
            <div className="py-4 px-5 border-b border-slate-200 bg-green-50 flex justify-between items-center">
              <h3 className="m-0 text-base font-extrabold text-green-800">💰 Confirm Cash Payment</h3>
              <button onClick={() => setBillingConfirmTarget(null)} className="bg-transparent border-0 text-lg cursor-pointer text-green-800">✕</button>
            </div>
            <form onSubmit={handleConfirmBillingCash} className="p-5 flex flex-col gap-3.5">
              {billingConfirmError && <div className="bg-red-50 border border-red-200 text-red-800 p-2.5 rounded-md text-xs">
                  ⚠️ {billingConfirmError}
                </div>}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Bill:</span>
                  <span className="font-bold">{billingConfirmTarget.bill_number}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Patient:</span>
                  <span className="font-semibold">{billingConfirmTarget.patient_first_name} {billingConfirmTarget.patient_last_name}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 mt-1">
                  <span className="font-bold">Fee:</span>
                  <span className="font-extrabold text-base text-green-600">₹{parseFloat(billingConfirmTarget.total_amount || 0).toFixed(2)}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt Memo / Note (Optional)
                </label>
                <input type="text" placeholder="e.g. Counter Cash #01" value={billingConfirmRef} onChange={e => setBillingConfirmRef(e.target.value)} className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
              </div>
              <div className="flex justify-end gap-2.5">
                <button type="button" onClick={() => setBillingConfirmTarget(null)} disabled={billingConfirming} className="py-2 px-3.5 rounded-md border border-slate-300 bg-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={billingConfirming} className={"py-2 px-4 rounded-md border-0 bg-green-600 text-white font-bold" + " " + (billingConfirming ? "cursor-not-allowed" : "cursor-pointer")}>
                  {billingConfirming ? 'Confirming...' : 'Confirm Cash Received'}
                </button>
              </div>
            </form>
          </div>
        </div>}
    </div>
  );
}