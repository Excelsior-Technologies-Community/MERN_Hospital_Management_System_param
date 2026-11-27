import React, { useState, useEffect } from 'react';
import {
  AuthNavbar,
  AppCard,
  StatusBadge,
  LightButton,
  ChangePasswordCard,
  CalendarIcon,
  StethoscopeIcon,
  LabIcon,
  PillIcon,
  AdmissionIcon,
  BillingIcon,
  ProfileIcon,
  LogoutIcon,
  MenuIcon,
  CloseIcon,
  QueueIcon,
} from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
import { useAuth } from '../context/AuthContext.jsx';
import { createAppointmentApiService } from '../api/appointmentApi.js';
import { createConsultationApiService } from '../api/consultationApi.js';
import { createLaboratoryApiService } from '../api/laboratoryApi.js';
import { createPharmacyApiService } from '../api/pharmacyApi.js';
import { createAdmissionApiService } from '../api/admissionApi.js';
import { createBillingApiService } from '../api/billingApi.js';
import { createPaymentApiService } from '../api/paymentApi.js';
import BookAppointmentModal from '../components/BookAppointmentModal.jsx';
import RescheduleAppointmentModal from '../components/RescheduleAppointmentModal.jsx';
import CancelAppointmentModal from '../components/CancelAppointmentModal.jsx';
import ViewAppointmentModal from '../components/ViewAppointmentModal.jsx';
import ViewPatientLabReportModal from '../components/ViewPatientLabReportModal.jsx';
import { ViewPharmacyReceiptModal } from '../components/ViewPharmacyReceiptModal.jsx';
import ViewPatientAdmissionModal from '../components/ViewPatientAdmissionModal.jsx';
import { ViewConsultationReceiptModal } from '../components/ViewConsultationReceiptModal.jsx';
export default function DashboardLanding() {
  const {
    user,
    apiUrl,
    token,
    logout,
    changePassword
  } = useAuth();
  const [activeTab, setActiveTab] = useState('appointments'); // 'appointments' | 'consultations' | 'lab' | 'profile'
  const [mobileOpen, setMobileOpen] = useState(false);

  // Profile State
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    phone: '',
    address: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: ''
  });
  const [saving, setSaving] = useState(false);

  // Appointments State
  const [appointments, setAppointments] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appError, setAppError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Consultations State
  const [consultations, setConsultations] = useState([]);
  const [loadingConsultations, setLoadingConsultations] = useState(false);
  const [consultationError, setConsultationError] = useState(null);

  // Laboratory State
  const [labTests, setLabTests] = useState([]);
  const [loadingLabTests, setLoadingLabTests] = useState(false);
  const [labTestsError, setLabTestsError] = useState(null);
  const [activeLabReportId, setActiveLabReportId] = useState(null);

  // Pharmacy State
  const [pharmacyBills, setPharmacyBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [billsError, setBillsError] = useState(null);
  const [activeReceiptBillId, setActiveReceiptBillId] = useState(null);

  // Medicine Lifecycle State (Task 19)
  const [medicineLifecycle, setMedicineLifecycle] = useState({
    prescribed: [],
    purchased: [],
    dispensed: [],
    refunded: [],
    counts: {
      totalPrescribed: 0,
      totalPurchased: 0,
      totalDispensed: 0,
      totalRefunded: 0
    }
  });
  const [loadingLifecycle, setLoadingLifecycle] = useState(false);
  const [lifecycleError, setLifecycleError] = useState(null);
  const [pharmacySubTab, setPharmacySubTab] = useState('lifecycle'); // 'lifecycle' | 'bills'
  const [lifecycleFilter, setLifecycleFilter] = useState('ALL'); // 'ALL' | 'PRESCRIBED' | 'PURCHASED' | 'DISPENSED' | 'REFUNDED'

  // Inpatient Admissions State
  const [admissions, setAdmissions] = useState([]);
  const [loadingAdmissions, setLoadingAdmissions] = useState(false);
  const [admissionsError, setAdmissionsError] = useState(null);
  const [activeAdmissionId, setActiveAdmissionId] = useState(null);

  // Appointment Modals
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [viewAppId, setViewAppId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const appointmentApi = createAppointmentApiService(apiUrl, token);
  const consultationApi = createConsultationApiService(apiUrl, token);
  const laboratoryApi = createLaboratoryApiService(apiUrl, token);
  const pharmacyApi = createPharmacyApiService(apiUrl, token);
  const admissionApi = createAdmissionApiService(apiUrl, token);
  const billingApi = createBillingApiService(apiUrl, token);
  const paymentApi = createPaymentApiService(apiUrl, token);
  const [payingId, setPayingId] = useState(null);

  const handlePayConsultation = async (app) => {
    try {
      setPayingId(app.id);
      setAppError(null);
      setSuccessMsg(null);

      const orderRes = await paymentApi.createConsultationOrder({
        appointmentId: app.id,
        billId: app.consultation_bill_id || undefined,
      });

      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Failed to create payment order');
      }

      const { orderId, amount, currency, keyId, patientName, patientEmail, patientPhone } = orderRes.data;

      const options = {
        key: keyId,
        amount: amount,
        currency: currency || 'INR',
        name: 'Hospital Management System',
        description: `Consultation Fee - Appt #${app.token_number || app.id}`,
        order_id: orderId,
        prefill: {
          name: patientName || user?.name || '',
          email: patientEmail || user?.email || '',
          contact: patientPhone || user?.phone || '',
        },
        theme: {
          color: '#0F766E',
        },
        handler: async function (response) {
          try {
            const verifyRes = await paymentApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyRes.success) {
              setSuccessMsg('Payment successful! Your consultation fee has been paid.');
              loadAppointments();
              loadConsultationBills();
            } else {
              setAppError(verifyRes.message || 'Payment verification failed');
            }
          } catch (verErr) {
            setAppError(verErr.message || 'Payment verification failed');
          } finally {
            setPayingId(null);
          }
        },
        modal: {
          ondismiss: function () {
            paymentApi.cancelPayment({ razorpay_order_id: orderId, reason: 'Modal closed by user' }).catch(() => {});
            setPayingId(null);
          },
        },
      };

      if (!window.Razorpay) {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => {
          const rzp = new window.Razorpay(options);
          rzp.on('payment.failed', (err) => {
            setAppError(err.error?.description || 'Payment transaction failed');
            setPayingId(null);
          });
          rzp.open();
        };
        script.onerror = () => {
          setAppError('Failed to load Razorpay payment SDK');
          setPayingId(null);
        };
        document.body.appendChild(script);
      } else {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (err) => {
          setAppError(err.error?.description || 'Payment transaction failed');
          setPayingId(null);
        });
        rzp.open();
      }
    } catch (err) {
      setAppError(err.message || 'Payment initiation error');
      setPayingId(null);
    }
  };

  const handlePayPharmacy = async (bill) => {
    try {
      setPayingId(bill.id);
      setBillsError(null);
      setSuccessMsg(null);

      const orderRes = await paymentApi.createPharmacyOrder({
        billId: bill.id,
      });

      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Failed to create pharmacy payment order');
      }

      const { orderId, amount, currency, keyId, patientName, patientEmail, patientPhone } = orderRes.data;

      const options = {
        key: keyId,
        amount: amount,
        currency: currency || 'INR',
        name: 'Hospital Management System',
        description: `Pharmacy Bill #${bill.bill_number}`,
        order_id: orderId,
        prefill: {
          name: patientName || user?.name || '',
          email: patientEmail || user?.email || '',
          contact: patientPhone || user?.phone || '',
        },
        theme: {
          color: '#0F766E',
        },
        handler: async function (response) {
          try {
            const verifyRes = await paymentApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyRes.success) {
              setSuccessMsg('Pharmacy payment successful! Bill is paid.');
              loadPharmacyBills();
              loadMedicineLifecycle();
            } else {
              setBillsError(verifyRes.message || 'Payment verification failed');
            }
          } catch (verErr) {
            setBillsError(verErr.message || 'Payment verification failed');
          } finally {
            setPayingId(null);
          }
        },
        modal: {
          ondismiss: function () {
            paymentApi.cancelPayment({ razorpay_order_id: orderId, reason: 'Modal closed by user' }).catch(() => {});
            setPayingId(null);
          },
        },
      };

      if (!window.Razorpay) {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => {
          const rzp = new window.Razorpay(options);
          rzp.on('payment.failed', (err) => {
            setBillsError(err.error?.description || 'Payment transaction failed');
            setPayingId(null);
          });
          rzp.open();
        };
        script.onerror = () => {
          setBillsError('Failed to load Razorpay payment SDK');
          setPayingId(null);
        };
        document.body.appendChild(script);
      } else {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (err) => {
          setBillsError(err.error?.description || 'Payment transaction failed');
          setPayingId(null);
        });
        rzp.open();
      }
    } catch (err) {
      setBillsError(err.message || 'Payment initiation error');
      setPayingId(null);
    }
  };

  // Consultation Billing State (Completed Bills Only - Task 18)
  const [consultationBills, setConsultationBills] = useState([]);
  const [loadingConsultationBills, setLoadingConsultationBills] = useState(false);
  const [consultationBillsError, setConsultationBillsError] = useState(null);
  const [activeConsultationReceiptId, setActiveConsultationReceiptId] = useState(null);
  const [billingSectionSubTab, setBillingSectionSubTab] = useState('consultation');
  const loadConsultationBills = async () => {
    try {
      setLoadingConsultationBills(true);
      setConsultationBillsError(null);
      const res = await billingApi.getMyConsultationBills();
      setConsultationBills(res.data.bills || []);
    } catch (err) {
      setConsultationBillsError(err.message);
    } finally {
      setLoadingConsultationBills(false);
    }
  };
  const loadPatientProfile = async () => {
    try {
      setLoadingProfile(true);
      setProfileError(null);
      const res = await fetch(`${apiUrl}/patients/me`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to load health profile');
      }
      setProfile(data.data);
      setEditForm({
        phone: data.data.phone || '',
        address: data.data.address || '',
        emergencyContactName: data.data.emergency_contact_name || '',
        emergencyContactRelation: data.data.emergency_contact_relation || '',
        emergencyContactPhone: data.data.emergency_contact_phone || ''
      });
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setLoadingProfile(false);
    }
  };
  const loadAppointments = async () => {
    try {
      setLoadingApps(true);
      setAppError(null);
      const res = await appointmentApi.getAppointments({
        status: statusFilter,
        limit: 50
      });
      setAppointments(res.data.appointments || []);
    } catch (err) {
      setAppError(err.message);
    } finally {
      setLoadingApps(false);
    }
  };
  const loadConsultations = async () => {
    try {
      setLoadingConsultations(true);
      setConsultationError(null);
      const res = await consultationApi.getMyConsultationHistory();
      setConsultations(res.data?.consultations || []);
    } catch (err) {
      setConsultationError(err.message);
    } finally {
      setLoadingConsultations(false);
    }
  };
  const loadLabTests = async () => {
    try {
      setLoadingLabTests(true);
      setLabTestsError(null);
      const res = await laboratoryApi.getMyLabTests();
      setLabTests(res.data?.labTests || []);
    } catch (err) {
      setLabTestsError(err.message);
    } finally {
      setLoadingLabTests(false);
    }
  };
  const loadPharmacyBills = async () => {
    try {
      setLoadingBills(true);
      setBillsError(null);
      const res = await pharmacyApi.getMyBills();
      setPharmacyBills(res.data?.bills || []);
    } catch (err) {
      setBillsError(err.message);
    } finally {
      setLoadingBills(false);
    }
  };
  const loadMedicineLifecycle = async () => {
    try {
      setLoadingLifecycle(true);
      setLifecycleError(null);
      const res = await pharmacyApi.getMyMedicinesLifecycle();
      setMedicineLifecycle(res.data || {
        prescribed: [],
        purchased: [],
        dispensed: [],
        refunded: [],
        counts: {}
      });
    } catch (err) {
      setLifecycleError(err.message);
    } finally {
      setLoadingLifecycle(false);
    }
  };
  const loadAdmissions = async () => {
    try {
      setLoadingAdmissions(true);
      setAdmissionsError(null);
      const res = await admissionApi.getMyAdmissions();
      setAdmissions(res.data || []);
    } catch (err) {
      setAdmissionsError(err.message || 'Failed to fetch admission records');
    } finally {
      setLoadingAdmissions(false);
    }
  };
  useEffect(() => {
    if (token) {
      loadPatientProfile();
      loadAppointments();
      loadConsultations();
      loadLabTests();
      loadPharmacyBills();
      loadMedicineLifecycle();
      loadAdmissions();
      loadConsultationBills();
    }
  }, [apiUrl, token, statusFilter]);
  const handleEditSubmit = async e => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch(`${apiUrl}/patients/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update contact info');
      setSuccessMsg('Your profile and contact details have been updated successfully.');
      setIsEditOpen(false);
      loadPatientProfile();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setSaving(false);
    }
  };
  const calculateAge = dobString => {
    if (!dobString) return '---';
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDate = new Date(diffMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };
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
              <h1 className="text-base font-bold text-slate-900 leading-tight">Patient Portal</h1>
              <span className="text-[11px] text-slate-500 font-medium">Hospital Management</span>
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
            Patient Services
          </div>
          <nav className="space-y-1">
            <button
              onClick={() => { setActiveTab('appointments'); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'appointments'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="w-5 h-5 shrink-0" />
              <span>My Appointments</span>
            </button>
            <button
              onClick={() => { setActiveTab('consultations'); loadConsultations(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'consultations'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <StethoscopeIcon className="w-5 h-5 shrink-0" />
              <span>My Consultations</span>
            </button>
            <button
              onClick={() => { setActiveTab('lab'); loadLabTests(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'lab'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <LabIcon className="w-5 h-5 shrink-0" />
              <span>Diagnostic Reports</span>
            </button>
            <button
              onClick={() => { setActiveTab('pharmacy'); loadPharmacyBills(); loadMedicineLifecycle(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'pharmacy'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <PillIcon className="w-5 h-5 shrink-0" />
              <span>Pharmacy &amp; Bills</span>
            </button>
            <button
              onClick={() => { setActiveTab('admissions'); loadAdmissions(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'admissions'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <AdmissionIcon className="w-5 h-5 shrink-0" />
              <span>Inpatient Admissions</span>
            </button>
            <button
              onClick={() => { setActiveTab('bills'); loadConsultationBills(); loadPharmacyBills(); loadMedicineLifecycle(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'bills'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <BillingIcon className="w-5 h-5 shrink-0" />
              <span>Bill &amp; Receipts</span>
            </button>
            <button
              onClick={() => { setActiveTab('profile'); loadPatientProfile(); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left cursor-pointer border-0 ${
                activeTab === 'profile'
                  ? 'bg-sky-50 text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <ProfileIcon className="w-5 h-5 shrink-0" />
              <span>Health Profile</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <StatusBadge status="active" label="PATIENT" />
            {profile?.uhid && (
              <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-200 px-2 py-0.5 rounded">
                {profile.uhid}
              </span>
            )}
          </div>
          <div className="text-xs font-semibold text-slate-900 truncate">
            {profile?.name || user?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Patient'}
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
              {activeTab === 'appointments' && 'Outpatient Appointments & Booking Desk'}
              {activeTab === 'consultations' && 'Clinical Consultations & E-Prescriptions'}
              {activeTab === 'lab' && 'Diagnostic Test Reports & Investigations'}
              {activeTab === 'pharmacy' && 'Pharmacy Medicine Tracking & Invoices'}
              {activeTab === 'admissions' && 'Inpatient (IPD) Admissions & Bed Stays'}
              {activeTab === 'bills' && 'Official Consultation & Pharmacy Fee Receipts'}
              {activeTab === 'profile' && 'Patient Health Record & Identification'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status="neutral" label="Port 3000" />
            {profile?.blood_group && (
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                Blood: {profile.blood_group}
              </span>
            )}
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto flex flex-col gap-6">
        {/* Success Alert */}
        {successMsg && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 sm:p-4 text-sm font-medium shadow-sm">
            ✅ {successMsg}
          </div>}

        {/* Tab 1: Appointments Management */}
        {activeTab === 'appointments' && <div className="flex flex-col gap-5">
            <AppCard title="Doctor Appointments & Consultation Desk" subtitle="Schedule outpatient appointments, select available slots, and track OPD token status">
              {/* Header Actions */}
              <div className="flex justify-between items-center mb-5 flex-wrap gap-3">
                {/* Status Filter Tabs */}
                <div className="flex gap-2 flex-wrap">
                  {['ALL', 'CONFIRMED', 'PENDING', 'COMPLETED', 'CANCELLED'].map(st => <button key={st} onClick={() => setStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (statusFilter === st ? "border-primary" : "border-slate-300") + " " + (statusFilter === st ? "bg-sky-100" : "bg-white") + " " + (statusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (statusFilter === st ? "font-semibold" : "font-medium")}>
                      {st === 'ALL' ? 'All Appointments' : st}
                    </button>)}
                </div>

                <LightButton variant="primary" onClick={() => setIsBookOpen(true)}>
                  ➕ Book New Appointment
                </LightButton>
              </div>

              {appError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm mb-4">
                  ⚠️ {appError}
                </div>}

              {/* Appointments List */}
              {loadingApps ? <div className="p-10 text-center text-slate-500">
                  Loading your scheduled appointments...
                </div> : appointments.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🗓️</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No appointments found
                  </div>
                  <div className="text-xs text-slate-500 mb-4">
                    You have not scheduled any appointments matching this filter yet.
                  </div>
                  <LightButton variant="primary" onClick={() => setIsBookOpen(true)}>
                    Book Your First Consultation
                  </LightButton>
                </div> : <div className="flex flex-col gap-3">
                  {appointments.map(app => {
              const isUpcoming = ['PENDING', 'CONFIRMED'].includes(app.status);
              return <div key={app.id} className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 flex justify-between items-center flex-wrap gap-4 transition-all">
                        {/* Left: Token & Doctor */}
                        <div className="flex gap-4 items-center">
                          <div className="bg-blue-50 border border-blue-200 rounded-lg w-16 h-16 flex flex-col items-center justify-center">
                            <span className="text-[10px] text-accent font-bold uppercase">
                              Token
                            </span>
                            <span className="text-2xl font-extrabold text-blue-700">
                              #{app.token_number}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-slate-900">
                                {app.doctor_name}
                              </span>
                              {app.appointment_type === 'FOLLOW_UP' && <span className="text-[11px] font-bold text-primary bg-sky-100 border border-sky-200 py-0.5 px-2 rounded-xl">
                                  🔄 Follow-Up
                                </span>}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {app.doctor_specialization} • {app.department_name}
                            </div>
                            <div className="text-xs text-primary font-semibold mt-1">
                              📅 {String(app.appointment_date).split('T')[0]} at {app.appointment_time}
                            </div>
                          </div>
                        </div>

                        {/* Middle: Status & Billing */}
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={getStatusBadgeVariant(app.status)} label={app.status} />
                          <div className="text-xs text-slate-500">
                            Fee: <strong>₹{app.consultation_fee}</strong> (
                            <span className={"font-semibold" + " " + (app.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-700")}>
                              {app.payment_status || 'PENDING'}
                            </span>
                            )
                          </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex gap-2 items-center flex-wrap">
                          {app.payment_status !== 'COMPLETED' && app.status !== 'CANCELLED' && app.status !== 'REJECTED' && (
                            <button
                              onClick={() => handlePayConsultation(app)}
                              disabled={payingId === app.id}
                              className="py-1 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                            >
                              {payingId === app.id ? '⏳ Processing...' : `💳 Pay Online (₹${app.billed_amount || app.consultation_fee})`}
                            </button>
                          )}
                          <LightButton variant="secondary" size="small" onClick={() => setViewAppId(app.id)}>
                            Details
                          </LightButton>

                          {app.status === 'COMPLETED' && <LightButton variant="primary" size="small" onClick={() => setViewAppId(app.id)}>
                              🩺 View Rx & Notes
                            </LightButton>}

                          {isUpcoming && <>
                              <LightButton variant="secondary" size="small" onClick={() => setRescheduleTarget(app)}>
                                🔄 Reschedule
                              </LightButton>
                              <LightButton variant="danger" size="small" onClick={() => setCancelTarget(app)}>
                                ✕ Cancel
                              </LightButton>
                            </>}
                        </div>
                      </div>;
            })}
                </div>}
            </AppCard>
          </div>}

        {/* Tab 2: Doctor Consultations & Prescriptions */}
        {activeTab === 'consultations' && <div className="flex flex-col gap-5">
            <AppCard title="Doctor Consultations & E-Prescriptions" subtitle="View your completed clinical consultations, prescribed medicines, dosage instructions, and follow-up plans">
              {consultationError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm mb-4">
                  ⚠️ {consultationError}
                </div>}

              {loadingConsultations ? <div className="p-10 text-center text-slate-500">
                  Loading your consultation records and prescriptions...
                </div> : consultations.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-4xl mb-2">🩺</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No consultation records yet
                  </div>
                  <div className="text-xs text-slate-500">
                    Your doctor consultations, vital readings, and e-prescriptions will appear here once an appointment is completed.
                  </div>
                </div> : <div className="flex flex-col gap-5">
                  {consultations.map(c => <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4 shadow-sm">
                      {/* Top Header */}
                      <div className="flex justify-between items-start border-b border-slate-100 pb-3.5 flex-wrap gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="text-base font-bold text-slate-900">
                              {c.doctor_name}
                            </span>
                            <span className={"text-xs font-bold py-0.5 px-2.5 rounded-xl" + " " + (c.patient_condition === 'Critical' ? "bg-red-100" : c.patient_condition === 'Improving' ? "bg-green-100" : "bg-sky-100") + " " + (c.patient_condition === 'Critical' ? "text-red-700" : c.patient_condition === 'Improving' ? "text-green-700" : "text-primary-700")}>
                              Condition: {c.patient_condition}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-[3px]">
                            {c.doctor_specialization} • {c.department_name}
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            📅 Visit Date: <strong>{new Date(c.visit_date_time || c.appointment_date).toLocaleDateString()}</strong> at {c.appointment_time || ''} • Token #{c.token_number}
                          </div>
                        </div>

                        <LightButton variant="secondary" size="small" onClick={() => setViewAppId(c.appointment_id)}>
                          📄 View Appointment & Fee Bill
                        </LightButton>
                      </div>

                      {/* Vitals Summary Strip */}
                      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5 bg-slate-50 py-3 px-4 rounded-lg border border-slate-200">
                        <div>
                          <div className="text-[11px] text-slate-500 uppercase font-semibold">
                            Blood Pressure
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {c.blood_pressure || `${c.blood_pressure_systolic}/${c.blood_pressure_diastolic}`} mmHg
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500 uppercase font-semibold">
                            Temperature
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {c.temperature_f}°F
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500 uppercase font-semibold">
                            SpO2
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {c.spo2_percentage}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500 uppercase font-semibold">
                            Heart Rate
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {c.heart_rate} bpm
                          </div>
                        </div>
                      </div>

                      {/* Clinical Observations */}
                      <div className="flex flex-col gap-1.5">
                        <div className="text-xs font-bold text-slate-600 uppercase">
                          Doctor's Clinical Notes
                        </div>
                        <div className="text-xs text-slate-800 bg-slate-100 p-3 rounded-md leading-relaxed">
                          {c.clinical_description}
                        </div>
                        {c.notes && <div className="text-xs text-slate-600 mt-1">
                            <strong>General Advice:</strong> {c.notes}
                          </div>}
                      </div>

                      {/* Prescriptions */}
                      {c.prescriptions && c.prescriptions.length > 0 && <div className="flex flex-col gap-2">
                          <div className="text-xs font-bold text-primary-700 uppercase">
                            💊 Prescribed Medications ({c.prescriptions.reduce((sum, rx) => sum + (rx.items?.length || 0), 0)})
                          </div>
                          <div className="flex flex-col gap-2">
                            {c.prescriptions.map(rx => rx.items?.map(item => <div key={item.id} className="border border-sky-200 bg-sky-50 rounded-lg py-3 px-3.5">
                                  <div className="flex justify-between items-center">
                                    <div>
                                      <strong className="text-sm text-slate-900">
                                        {item.brand_name}
                                      </strong>{' '}
                                      <span className="text-xs text-slate-600">
                                        ({item.generic_name}) - {item.strength}
                                      </span>
                                    </div>
                                    <span className={"text-[11px] font-bold py-[3px] px-2 rounded-xl" + " " + (item.meal_timing === 'BEFORE_MEAL' ? "bg-amber-100" : "bg-green-100") + " " + (item.meal_timing === 'BEFORE_MEAL' ? "text-amber-800" : "text-green-800")}>
                                      {item.meal_timing === 'BEFORE_MEAL' ? '🍽️ Before Meal' : '🍽️ After Meal'}
                                    </span>
                                  </div>
                                  <div className="text-xs text-primary font-semibold mt-1">
                                    Dosage: {item.dosage_form || 'Tablet'} • Frequency: {item.frequency} • Duration: {item.duration_days} days • Total Quantity: {item.total_quantity}
                                  </div>
                                  {item.instructions && <div className="text-xs text-slate-500 mt-[3px]">
                                      Instructions: {item.instructions}
                                    </div>}
                                </div>))}
                          </div>
                        </div>}

                      {/* Follow-up Note */}
                      {c.followUp && <div className="border border-emerald-200 bg-emerald-50 rounded-lg py-3 px-3.5 flex justify-between items-center flex-wrap gap-2">
                          <div>
                            <div className="text-xs font-bold text-emerald-800">
                              📅 Scheduled Follow-Up Appointment
                            </div>
                            <div className="text-xs text-emerald-700 mt-0.5">
                              Date: <strong>{String(c.followUp.scheduled_date || c.followUp.follow_up_date).split('T')[0]}</strong>
                              {c.followUp.scheduled_time && ` at ${c.followUp.scheduled_time}`}
                              {c.followUp.scheduled_token && ` (Token #${c.followUp.scheduled_token})`}
                              {' • '}Status: <strong>Confirmed</strong>
                            </div>
                            {c.followUp.notes && <div className="text-[11px] text-emerald-800 mt-0.5">
                                Note: {c.followUp.notes}
                              </div>}
                          </div>
                          <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 py-[3px] px-2 rounded-xl">
                            CONFIRMED
                          </span>
                        </div>}
                    </div>)}
                </div>}
            </AppCard>
          </div>}

        {/* Tab 3: Laboratory & Diagnostic Reports */}
        {activeTab === 'lab' && <div className="flex flex-col gap-5">
            {/* Metric Summary Cards */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-4 px-[18px]">
                <span className="text-[11px] text-slate-500 font-bold uppercase">Total Investigations</span>
                <div className="text-2xl font-extrabold text-primary mt-1">{labTests.length}</div>
                <span className="text-[11px] text-primary">Tests prescribed for you</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-[18px]">
                <span className="text-[11px] text-slate-500 font-bold uppercase">Verified Reports</span>
                <div className="text-2xl font-extrabold text-green-600 mt-1">
                  {labTests.filter(t => t.test_status === 'COMPLETED').length}
                </div>
                <span className="text-[11px] text-green-600">Ready to view & download</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-[18px]">
                <span className="text-[11px] text-slate-500 font-bold uppercase">In Progress / Pending</span>
                <div className="text-2xl font-extrabold text-amber-600 mt-1">
                  {labTests.filter(t => t.test_status !== 'COMPLETED' && t.test_status !== 'CANCELLED').length}
                </div>
                <span className="text-[11px] text-amber-600">Sample / testing queue</span>
              </div>
            </div>

            <AppCard title="My Diagnostic Investigation Orders & Reports" subtitle="Access prescribed laboratory tests, fulfillment statuses, and verified diagnostic reports">
              {labTestsError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm mb-4">
                  ⚠️ {labTestsError}
                </div>}

              {loadingLabTests ? <div className="p-10 text-center text-slate-500">
                  Loading diagnostic investigation records...
                </div> : labTests.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🔬</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No laboratory tests requested yet
                  </div>
                  <div className="text-xs text-slate-500">
                    When a doctor orders diagnostic investigations during consultation, they will appear here.
                  </div>
                </div> : <div className="flex flex-col gap-3.5">
                  {labTests.map(t => <div key={t.id} className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 flex flex-col gap-3 transition-all">
                      {/* Top Row: Test Name & Status */}
                      <div className="flex justify-between items-start flex-wrap gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">🔬</span>
                            <span className="text-sm font-bold text-slate-900">
                              {t.test_name}
                            </span>
                            <span className="font-mono text-[11px] font-bold bg-blue-50 text-blue-700 py-0.5 px-1.5 rounded">
                              {t.test_code}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            Category: <strong>{t.category}</strong> • Specimen: <strong>{t.sample_type || 'General'}</strong>
                          </div>
                        </div>

                        <div className="flex gap-2 items-center">
                          <span className={"text-[11px] font-bold py-[3px] px-2 rounded-xl" + " " + (t.payment_status === 'PAID' ? "bg-green-100" : "bg-amber-100") + " " + (t.payment_status === 'PAID' ? "text-green-800" : "text-amber-800")}>
                            Payment: {t.payment_status}
                          </span>
                          <span className={"text-[11px] font-bold py-[3px] px-2 rounded-xl" + " " + (t.test_status === 'COMPLETED' ? "bg-green-100" : t.test_status === 'CANCELLED' ? "bg-red-100" : "bg-indigo-100") + " " + (t.test_status === 'COMPLETED' ? "text-green-800" : t.test_status === 'CANCELLED' ? "text-red-800" : "text-indigo-800")}>
                            Status: {t.test_status}
                          </span>
                        </div>
                      </div>

                      {/* Middle Details Grid */}
                      <div className="bg-slate-50 py-2.5 px-3.5 rounded-md border border-slate-200 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2.5 text-xs">
                        <div>
                          <span className="text-slate-500">Prescribed by:</span>{' '}
                          <strong className="text-slate-900">{t.doctor_name}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Appointment Date:</span>{' '}
                          <strong className="text-slate-900">
                            {t.appointment_date ? String(t.appointment_date).split('T')[0] : 'N/A'} (Token #{t.token_number})
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Hospital:</span>{' '}
                          <strong className="text-slate-900">{t.hospital_name}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Test Fee:</span>{' '}
                          <strong className="text-slate-900">₹{t.amount_charged}</strong>
                        </div>
                      </div>

                      {/* Findings if completed */}
                      {t.conclusion && <div className="bg-green-50 border border-green-200 rounded-md py-2.5 px-3.5 text-xs text-green-800">
                          <strong>Diagnostic Conclusion:</strong> {t.conclusion}
                        </div>}

                      {/* Action Bar */}
                      <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                        <div className="text-xs text-slate-500">
                          {t.test_status === 'ORDERED' && '📍 Please present at the hospital laboratory counter for specimen collection.'}
                          {t.test_status === 'SAMPLE_COLLECTED' && '🧪 Specimen collected. Sample preparation in progress.'}
                          {t.test_status === 'PROCESSING' && '🔬 Diagnostic processing run underway.'}
                          {t.test_status === 'COMPLETED' && '✅ Official diagnostic report verified and ready for download.'}
                          {t.test_status === 'CANCELLED' && '❌ Investigation order was cancelled.'}
                        </div>

                        {t.test_status === 'COMPLETED' && t.report_id && <LightButton variant="primary" size="small" onClick={() => setActiveLabReportId(t.report_id)}>
                            📄 View / Download Report
                          </LightButton>}
                      </div>
                    </div>)}
                </div>}
            </AppCard>
          </div>}

        {/* Tab: Pharmacy & Prescriptions */}
        {activeTab === 'pharmacy' && <div className="flex flex-col gap-5">
            {billsError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
                ⚠️ {billsError}
              </div>}
            {lifecycleError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
                ⚠️ {lifecycleError}
              </div>}

            {/* Quick Metrics */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <div className="text-xs text-slate-500 font-semibold uppercase">Prescribed</div>
                <div className="text-2xl font-extrabold text-blue-600 mt-1">
                  {medicineLifecycle.counts?.totalPrescribed || 0}
                </div>
                <div className="text-xs text-slate-500">By Doctor in OPD/IPD</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <div className="text-xs text-slate-500 font-semibold uppercase">Purchased</div>
                <div className="text-2xl font-extrabold text-primary mt-1">
                  {medicineLifecycle.counts?.totalPurchased || 0}
                </div>
                <div className="text-xs text-slate-500">Billed at counter</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <div className="text-xs text-slate-500 font-semibold uppercase">Dispensed</div>
                <div className="text-2xl font-extrabold text-green-600 mt-1">
                  {medicineLifecycle.counts?.totalDispensed || 0}
                </div>
                <div className="text-xs text-slate-500">Handed over by pharmacy</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <div className="text-xs text-slate-500 font-semibold uppercase">Refunded</div>
                <div className="text-2xl font-extrabold text-red-600 mt-1">
                  {medicineLifecycle.counts?.totalRefunded || 0}
                </div>
                <div className="text-xs text-slate-500">Returns recorded</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
                <div className="text-xs text-slate-500 font-semibold uppercase">Pharmacy Invoices</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {pharmacyBills.length}
                </div>
                <div className="text-xs text-slate-500">Total generated bills</div>
              </div>
            </div>

            {/* Sub-Category Switcher */}
            <div className="flex gap-3 border-b border-slate-200 pb-3">
              <button onClick={() => setPharmacySubTab('lifecycle')} className={"py-2 px-[18px] rounded-full border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'lifecycle' ? "bg-primary" : "bg-slate-100") + " " + (pharmacySubTab === 'lifecycle' ? "text-white" : "text-slate-600")}>
                <QueueIcon className="w-4 h-4 shrink-0" />
                <span>Medicine Lifecycle & History</span>
              </button>

              <button onClick={() => setPharmacySubTab('bills')} className={"py-2 px-[18px] rounded-full border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (pharmacySubTab === 'bills' ? "bg-primary" : "bg-slate-100") + " " + (pharmacySubTab === 'bills' ? "text-white" : "text-slate-600")}>
                <BillingIcon className="w-4 h-4 shrink-0" />
                <span>Pharmacy Invoices & Receipts ({pharmacyBills.length})</span>
              </button>
            </div>

            {/* 1. Medicine Lifecycle View */}
            {pharmacySubTab === 'lifecycle' && <div className="flex flex-col gap-4">
                {/* Lifecycle Filter Buttons */}
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-xs font-semibold text-slate-600 mr-1.5">Filter Lifecycle:</span>
                  {[{
              key: 'ALL',
              label: 'All Lifecycle Stages'
            }, {
              key: 'PRESCRIBED',
              label: `📋 Prescribed (${medicineLifecycle.counts?.totalPrescribed || 0})`
            }, {
              key: 'PURCHASED',
              label: `💳 Purchased (${medicineLifecycle.counts?.totalPurchased || 0})`
            }, {
              key: 'DISPENSED',
              label: `📦 Dispensed (${medicineLifecycle.counts?.totalDispensed || 0})`
            }, {
              key: 'REFUNDED',
              label: `🔄 Refunded (${medicineLifecycle.counts?.totalRefunded || 0})`
            }].map(f => <button key={f.key} onClick={() => setLifecycleFilter(f.key)} className={"py-1.5 px-3.5 rounded-2xl border border-slate-200 text-xs cursor-pointer" + " " + (lifecycleFilter === f.key ? "border-primary" : "border-slate-300") + " " + (lifecycleFilter === f.key ? "bg-sky-100" : "bg-white") + " " + (lifecycleFilter === f.key ? "text-primary-700" : "text-slate-600") + " " + (lifecycleFilter === f.key ? "font-bold" : "font-medium")}>
                      {f.label}
                    </button>)}
                </div>

                {loadingLifecycle ? <div className="p-10 text-center text-slate-500">
                    Loading your medicine lifecycle history...
                  </div> : <div className="flex flex-col gap-5">
                    {/* Stage 1: Prescribed Medicines */}
                    {(lifecycleFilter === 'ALL' || lifecycleFilter === 'PRESCRIBED') && <AppCard title="📋 Prescribed Medicines" subtitle="Medicines prescribed by your attending physicians during consultations or daily rounds">
                        {!medicineLifecycle.prescribed || medicineLifecycle.prescribed.length === 0 ? <div className="p-6 text-center text-slate-500 text-xs">
                            No doctor prescriptions recorded yet.
                          </div> : <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs text-left">
                              <thead>
                                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                  <th className="py-2.5 px-3">Date</th>
                                  <th className="py-2.5 px-3">Medicine</th>
                                  <th className="py-2.5 px-3">Dosage & Frequency</th>
                                  <th className="py-2.5 px-3 text-center">Duration</th>
                                  <th className="py-2.5 px-3 text-center">Total Qty</th>
                                  <th className="py-2.5 px-3">Prescribed By</th>
                                  <th className="py-2.5 px-3">Instructions</th>
                                  <th className="py-2.5 px-3">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {medicineLifecycle.prescribed.map(rxItem => <tr key={`rx-${rxItem.item_id}`} className="border-b border-slate-100">
                                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                      {rxItem.prescription_date ? new Date(rxItem.prescription_date).toLocaleDateString() : '—'}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="font-bold text-slate-900">{rxItem.medicine_name}</div>
                                      <div className="text-[11px] text-slate-500">
                                        {rxItem.dosage_form || 'Medicine'} • {rxItem.strength || 'Standard'}
                                        {rxItem.generic_name && ` (${rxItem.generic_name})`}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-700">
                                      <div>{rxItem.dosage || 'As directed'}</div>
                                      <div className="text-[11px] text-slate-500">{rxItem.frequency || 'Regular'}</div>
                                    </td>
                                    <td className="py-2.5 px-3 text-center text-slate-700">
                                      {rxItem.duration_days ? `${rxItem.duration_days} days` : '—'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                                      {rxItem.total_quantity}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="font-semibold text-slate-800">{rxItem.doctor_name || 'Hospital Doctor'}</div>
                                      <div className="text-[11px] text-slate-500">{rxItem.doctor_specialization || 'Consultant'}</div>
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                                      {rxItem.instructions || 'Follow doctor directions'}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span className={"py-0.5 px-2 rounded-xl text-[11px] font-bold" + " " + (rxItem.prescription_status === 'ACTIVE' ? "bg-blue-50" : "bg-slate-100") + " " + (rxItem.prescription_status === 'ACTIVE' ? "text-blue-700" : "text-slate-600")}>
                                        {rxItem.prescription_status || 'PRESCRIBED'}
                                      </span>
                                    </td>
                                  </tr>)}
                              </tbody>
                            </table>
                          </div>}
                      </AppCard>}

                    {/* Stage 2: Purchased Medicines */}
                    {(lifecycleFilter === 'ALL' || lifecycleFilter === 'PURCHASED') && <AppCard title="💳 Purchased Medicines" subtitle="Medicines billed and paid for at hospital pharmacy counters">
                        {!medicineLifecycle.purchased || medicineLifecycle.purchased.length === 0 ? <div className="p-6 text-center text-slate-500 text-xs">
                            No purchased medicine records found.
                          </div> : <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs text-left">
                              <thead>
                                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                  <th className="py-2.5 px-3">Bill #</th>
                                  <th className="py-2.5 px-3">Date</th>
                                  <th className="py-2.5 px-3">Medicine</th>
                                  <th className="py-2.5 px-3 text-center">Purchased Qty</th>
                                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                                  <th className="py-2.5 px-3 text-right">Total</th>
                                  <th className="py-2.5 px-3">Payment</th>
                                  <th className="py-2.5 px-3">Dispense Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {medicineLifecycle.purchased.map(purItem => <tr key={`pur-${purItem.transaction_item_id}`} className="border-b border-slate-100">
                                    <td className="py-2.5 px-3 font-bold text-slate-900">
                                      {purItem.bill_number}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500">
                                      {purItem.bill_date ? String(purItem.bill_date).split('T')[0] : '—'}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="font-bold text-slate-900">{purItem.medicine_name}</div>
                                      <div className="text-[11px] text-slate-500">
                                        {purItem.dosage_form} • {purItem.strength}
                                        {purItem.generic_name && ` (${purItem.generic_name})`}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold">
                                      {purItem.quantity}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-slate-500">
                                      ₹{Number(purItem.unit_price).toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                      ₹{Number(purItem.total_price).toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span className={"py-0.5 px-2 rounded-xl text-[11px] font-bold" + " " + (purItem.payment_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (purItem.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                                        {purItem.payment_status} ({purItem.payment_method || 'CASH'})
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span className={"py-0.5 px-2 rounded-xl text-[11px] font-bold" + " " + (purItem.dispensed_at ? "bg-indigo-100" : "bg-amber-100") + " " + (purItem.dispensed_at ? "text-indigo-800" : "text-amber-700")}>
                                        {purItem.dispensed_at ? '✓ Dispensed' : '⏳ Pending'}
                                      </span>
                                    </td>
                                  </tr>)}
                              </tbody>
                            </table>
                          </div>}
                      </AppCard>}

                    {/* Stage 3: Dispensed Medicines */}
                    {(lifecycleFilter === 'ALL' || lifecycleFilter === 'DISPENSED') && <AppCard title="📦 Dispensed Medicines" subtitle="Medicines physically fulfilled and verified by the hospital pharmacy staff">
                        {!medicineLifecycle.dispensed || medicineLifecycle.dispensed.length === 0 ? <div className="p-6 text-center text-slate-500 text-xs">
                            No dispensed medicines recorded yet.
                          </div> : <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs text-left">
                              <thead>
                                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                  <th className="py-2.5 px-3">Bill #</th>
                                  <th className="py-2.5 px-3">Medicine</th>
                                  <th className="py-2.5 px-3 text-center">Dispensed Qty</th>
                                  <th className="py-2.5 px-3">Dispensed By</th>
                                  <th className="py-2.5 px-3">Dispensed Date & Time</th>
                                  <th className="py-2.5 px-3 text-center">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {medicineLifecycle.dispensed.map(dispItem => <tr key={`disp-${dispItem.transaction_item_id}`} className="border-b border-slate-100">
                                    <td className="py-2.5 px-3 font-bold text-slate-900">
                                      {dispItem.bill_number}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="font-bold text-slate-900">{dispItem.medicine_name}</div>
                                      <div className="text-[11px] text-slate-500">
                                        {dispItem.dosage_form} • {dispItem.strength}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-green-600">
                                      {dispItem.quantity}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-700">
                                      {dispItem.dispensed_by_name || 'Pharmacist'}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500">
                                      {dispItem.dispensed_at ? new Date(dispItem.dispensed_at).toLocaleString() : '—'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                      <span className="py-0.5 px-2 rounded-xl text-[11px] font-bold bg-green-100 text-green-800">
                                        ✓ Completed
                                      </span>
                                    </td>
                                  </tr>)}
                              </tbody>
                            </table>
                          </div>}
                      </AppCard>}

                    {/* Stage 4: Refunded Medicines */}
                    {(lifecycleFilter === 'ALL' || lifecycleFilter === 'REFUNDED') && <AppCard title="🔄 Refunded Medicine Records" subtitle="Returned items processed and approved by hospital administration">
                        {!medicineLifecycle.refunded || medicineLifecycle.refunded.length === 0 ? <div className="p-6 text-center text-slate-500 text-xs">
                            No returned or refunded medicines recorded for your account.
                          </div> : <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs text-left">
                              <thead>
                                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                  <th className="py-2.5 px-3">Bill #</th>
                                  <th className="py-2.5 px-3">Medicine</th>
                                  <th className="py-2.5 px-3 text-center">Returned Qty</th>
                                  <th className="py-2.5 px-3 text-right">Refund Amount</th>
                                  <th className="py-2.5 px-3">Reason</th>
                                  <th className="py-2.5 px-3">Refund Date</th>
                                  <th className="py-2.5 px-3 text-center">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {medicineLifecycle.refunded.map(refItem => <tr key={`ref-${refItem.id}`} className="border-b border-slate-100">
                                    <td className="py-2.5 px-3 font-bold text-slate-900">
                                      {refItem.bill_number}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-slate-900">
                                      {refItem.medicine_name}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-red-600">
                                      {refItem.quantity}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-bold text-red-600">
                                      ₹{Number(refItem.refund_amount).toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500">
                                      {refItem.reason || 'Patient return'}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500">
                                      {refItem.refunded_at ? new Date(refItem.refunded_at).toLocaleDateString() : '—'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                      <span className="py-0.5 px-2 rounded-xl text-[11px] font-bold bg-red-100 text-red-800">
                                        {refItem.refund_status || 'PROCESSED'}
                                      </span>
                                    </td>
                                  </tr>)}
                              </tbody>
                            </table>
                          </div>}
                      </AppCard>}
                  </div>}
              </div>}

            {/* 2. Pharmacy Invoices Sub-View */}
            {pharmacySubTab === 'bills' && <AppCard title="My Pharmacy Invoices & Purchased Medicines" subtitle="Detailed record of medicines prescribed and billed at hospital pharmacy counters">
                {loadingBills ? <div className="p-10 text-center text-slate-500">
                    Loading your pharmacy bills...
                  </div> : pharmacyBills.length === 0 ? <div className="p-10 text-center text-slate-500">
                    No pharmacy invoices recorded for your account yet.
                  </div> : <div className="flex flex-col gap-4">
                    {pharmacyBills.map(bill => {
              const isPaid = bill.payment_status === 'COMPLETED';
              const isDispensed = !!bill.dispensed_at;
              return <div key={bill.id} className="border border-slate-200 rounded-xl py-[18px] px-5 bg-white flex flex-col gap-3.5">
                          {/* Header */}
                          <div className="flex justify-between items-start flex-wrap gap-2">
                            <div>
                              <div className="flex items-center gap-2.5">
                                <h4 className="m-0 text-base font-bold text-slate-900">
                                  Invoice #{bill.bill_number}
                                </h4>
                                <span className={"text-[11px] font-bold py-[3px] px-2 rounded-xl" + " " + (isPaid ? "bg-green-100" : "bg-amber-100") + " " + (isPaid ? "text-green-800" : "text-amber-800")}>
                                  {bill.payment_status} ({bill.payment_method || 'PENDING'})
                                </span>
                                <span className={"text-[11px] font-bold py-[3px] px-2 rounded-xl" + " " + (isDispensed ? "bg-indigo-100" : "bg-slate-100") + " " + (isDispensed ? "text-indigo-800" : "text-slate-500")}>
                                  {isDispensed ? '✓ Dispensed' : '⏳ Awaiting Dispense'}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 mt-1">
                                Hospital: <strong>{bill.hospital_name || 'Hospital Pharmacy'}</strong> • Date: {bill.created_at ? new Date(bill.created_at).toLocaleDateString() : '—'}
                                {bill.doctor_name && <span> • Prescribed by: {bill.doctor_name}</span>}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-xs text-slate-500">Total Amount</div>
                              <div className="text-xl font-extrabold text-primary">
                                ₹{Number(bill.net_amount).toFixed(2)}
                              </div>
                            </div>
                          </div>

                          {/* Items Table */}
                          {bill.items && bill.items.length > 0 && <div className="border border-slate-100 rounded-md overflow-hidden">
                              <table className="w-full border-collapse text-xs text-left">
                                <thead>
                                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                    <th className="py-2 px-3">Medicine</th>
                                    <th className="py-2 px-3">Batch No</th>
                                    <th className="py-2 px-3 text-center">Quantity</th>
                                    <th className="py-2 px-3 text-right">Unit Price</th>
                                    <th className="py-2 px-3 text-right">Total</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {bill.items.map((item, idx) => <tr key={item.id || idx} className="border-b border-slate-50">
                                      <td className="py-2 px-3">
                                        <strong className="text-slate-900">{item.brand_name}</strong>
                                        {item.generic_name && <span className="text-slate-500 ml-1.5">({item.generic_name})</span>}
                                      </td>
                                      <td className="py-2 px-3 font-mono text-slate-600">
                                        {item.batch_number || '—'}
                                      </td>
                                      <td className="py-2 px-3 text-center font-semibold">
                                        {item.quantity}
                                      </td>
                                      <td className="py-2 px-3 text-right text-slate-500">
                                        ₹{Number(item.unit_price).toFixed(2)}
                                      </td>
                                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                                        ₹{Number(item.total_price).toFixed(2)}
                                      </td>
                                    </tr>)}
                                </tbody>
                              </table>
                            </div>}

                          {/* Action Bar */}
                          <div className="flex justify-end gap-2 pt-2 border-t border-slate-50 items-center">
                            {!isPaid && (
                              <button
                                onClick={() => handlePayPharmacy(bill)}
                                disabled={payingId === bill.id}
                                className="py-1 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                              >
                                {payingId === bill.id ? '⏳ Processing...' : `💳 Pay Online (₹${Number(bill.net_amount).toFixed(2)})`}
                              </button>
                            )}
                            <LightButton variant="primary" size="small" onClick={() => setActiveReceiptBillId(bill.id)}>
                              🧾 View & Print Detailed Receipt
                            </LightButton>
                          </div>
                        </div>;
            })}
                  </div>}
              </AppCard>}
          </div>}

        {/* Tab: Inpatient (IPD) Admissions */}
        {activeTab === 'admissions' && <div className="flex flex-col gap-5">
            {admissionsError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
                ⚠️ {admissionsError}
              </div>}

            <AppCard title="🏥 My Inpatient (IPD) Admissions & Bed Stays" subtitle="View your hospital admissions, attending physicians, assigned rooms, and discharge instructions">
              {loadingAdmissions ? <div className="p-8 text-center text-slate-500">
                  Loading your admission records...
                </div> : admissions.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <div className="text-3xl mb-2">🏥</div>
                  <div className="text-base font-semibold text-slate-900 mb-1">
                    No Inpatient Admissions Found
                  </div>
                  <div className="text-xs text-slate-500">
                    You have no hospital admission records on file.
                  </div>
                </div> : <div className="flex flex-col gap-4">
                  {admissions.map(adm => <div key={adm.id} className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 flex flex-col gap-3.5 shadow-sm">
                      {/* Admission Header */}
                      <div className="flex items-center justify-between flex-wrap gap-2.5 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-sm bg-blue-50 text-blue-700 py-[3px] px-2 rounded-md border border-blue-200">
                            {adm.admission_number}
                          </span>
                          <span className="text-xs text-slate-500">
                            {adm.hospital_name || 'Hospital Inpatient'}
                          </span>
                        </div>

                        <span className={"py-[3px] px-2.5 rounded-full text-xs font-bold" + " " + (adm.status === 'ADMITTED' ? "bg-emerald-50" : "bg-slate-100") + " " + (adm.status === 'ADMITTED' ? "text-emerald-700" : "text-slate-600") + " " + (adm.status === 'ADMITTED' ? "border border-emerald-200" : "border border-slate-300")}>
                          {adm.status === 'ADMITTED' ? '🏥 CURRENTLY INPATIENT' : `🏁 ${adm.status}`}
                        </span>
                      </div>

                      {/* Stay Info */}
                      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 text-[11px] uppercase font-semibold">
                            Attending Doctor
                          </span>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {adm.doctor_name}
                          </div>
                          <div className="text-[11px] text-slate-500">{adm.doctor_specialization}</div>
                        </div>

                        <div>
                          <span className="text-slate-500 text-[11px] uppercase font-semibold">
                            Admission Date & Type
                          </span>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {new Date(adm.admission_date).toLocaleDateString()}
                          </div>
                          <div className={"text-[11px] font-semibold" + " " + (adm.admission_type === 'EMERGENCY' ? "text-red-600" : "text-primary")}>
                            {adm.admission_type}
                          </div>
                        </div>

                        <div>
                          <span className="text-slate-500 text-[11px] uppercase font-semibold">
                            Ward & Bed
                          </span>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {adm.ward_name || 'General Inpatient'}
                          </div>
                          <div className="text-[11px] text-emerald-600 font-semibold">
                            {adm.bed_number ? `Bed #${adm.bed_number}` : 'No bed allocated'}
                          </div>
                        </div>
                      </div>

                      {/* Diagnosis */}
                      {adm.provisional_diagnosis && <div className="bg-slate-50 py-2.5 px-3.5 rounded-md text-xs">
                          <span className="font-semibold text-slate-600">Provisional Diagnosis: </span>
                          <span className="text-slate-800">{adm.provisional_diagnosis}</span>
                        </div>}

                      {/* Discharge Summary Banner */}
                      {adm.status === 'DISCHARGED' && adm.discharge_summary && <div className="bg-green-50 border border-green-200 rounded-lg py-3 px-3.5 text-xs text-green-800">
                          <div className="font-bold mb-1">
                            📋 Discharge Summary:
                          </div>
                          <div className="whitespace-pre-wrap text-emerald-900">
                            {adm.discharge_summary}
                          </div>
                        </div>}

                      {/* Action Bar */}
                      <div className="flex justify-end pt-2 border-t border-slate-50">
                        <LightButton variant="primary" size="small" onClick={() => setActiveAdmissionId(adm.id)}>
                          👁️ View Full Stay Timeline
                        </LightButton>
                      </div>
                    </div>)}
                </div>}
            </AppCard>
          </div>}

        {/* ========================================================================= */}
        {/* DEDICATED BILL & PAYMENT SECTION (Task 18)                                */}
        {/* ========================================================================= */}
        {activeTab === 'bills' && <div className="flex flex-col gap-5">
            {consultationBillsError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
                ⚠️ {consultationBillsError}
              </div>}

            {/* Sub-Category Switcher: Distinguish Consultation Bills from Pharmacy Bills */}
            <div className="flex gap-3 border-b border-slate-200 pb-3">
              <button onClick={() => setBillingSectionSubTab('consultation')} className={"py-2 px-[18px] rounded-full border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (billingSectionSubTab === 'consultation' ? "bg-primary" : "bg-slate-100") + " " + (billingSectionSubTab === 'consultation' ? "text-white" : "text-slate-600")}>
                <StethoscopeIcon className="w-4 h-4 shrink-0" />
                <span>Doctor Consultation Bills ({consultationBills.length})</span>
              </button>

              <button onClick={() => setBillingSectionSubTab('pharmacy')} className={"py-2 px-[18px] rounded-full border-0 font-bold text-xs cursor-pointer flex items-center gap-1.5" + " " + (billingSectionSubTab === 'pharmacy' ? "bg-primary" : "bg-slate-100") + " " + (billingSectionSubTab === 'pharmacy' ? "text-white" : "text-slate-600")}>
                <PillIcon className="w-4 h-4 shrink-0" />
                <span>Pharmacy Medicine Bills ({pharmacyBills.length})</span>
              </button>
            </div>

            {/* Consultation Bills View */}
            {billingSectionSubTab === 'consultation' && <div className="flex flex-col gap-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg py-3 px-4 text-xs text-emerald-800 flex items-center gap-2.5">
                  <span className="text-lg">🧾</span>
                  <span>
                    <strong>Official Consultation Receipts:</strong> Displaying all paid and completed consultation fee receipts. Cash payments confirmed at the reception desk appear here immediately. Medicine and laboratory investigation fees are billed separately.
                  </span>
                </div>

                <AppCard className="p-0 overflow-hidden">
                  {loadingConsultationBills ? <div className="p-10 text-center text-slate-500">
                      Loading your consultation bills...
                    </div> : consultationBills.length === 0 ? <div className="p-10 text-center text-slate-500">
                      <div className="text-3xl mb-2">🧾</div>
                      <div className="font-semibold text-slate-900">No Completed Consultation Bills</div>
                      <div className="text-xs mt-1">
                        You do not have any completed consultation fee receipts yet. If you paid via cash at reception, your bill will appear here as soon as the cashier confirms payment.
                      </div>
                    </div> : <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <th className="py-3 px-4">Bill #</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Doctor &amp; Department</th>
                            <th className="py-3 px-4">Appointment</th>
                            <th className="py-3 px-4 text-right">Consultation Fee</th>
                            <th className="py-3 px-4 text-right">Total Paid</th>
                            <th className="py-3 px-4">Method</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-center">Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {consultationBills.map(b => <tr key={b.id} className="border-b border-slate-100">
                              <td className="py-3 px-4 font-bold text-slate-900">
                                {b.bill_number}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {b.paid_at ? new Date(b.paid_at).toLocaleDateString() : b.bill_date ? String(b.bill_date).split('T')[0] : 'N/A'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-800">{b.doctor_name}</div>
                                <div className="text-[11px] text-slate-500">{b.department_name || b.doctor_specialization}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-xs text-slate-800">Token #{b.token_number}</div>
                                <div className="text-[11px] text-slate-500">{b.appointment_date} ({b.appointment_time})</div>
                              </td>
                              <td className="py-3 px-4 text-right text-slate-600">
                                ₹{parseFloat(b.consultation_fee || 0).toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-right font-extrabold text-emerald-600">
                                ₹{parseFloat(b.total_amount || 0).toFixed(2)}
                              </td>
                              <td className="py-3 px-4">
                                <span className={"py-[3px] px-2 rounded text-[11px] font-bold" + " " + (b.payment_method === 'UPI_GPAY' ? "bg-blue-50" : "bg-slate-100") + " " + (b.payment_method === 'UPI_GPAY' ? "text-blue-700" : "text-slate-600")}>
                                  {b.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <StatusBadge status={b.payment_status} />
                              </td>
                              <td className="py-3 px-4 text-center">
                                <button onClick={() => setActiveConsultationReceiptId(b.id)} className="py-1.5 px-3 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-900 cursor-pointer inline-flex items-center gap-1">
                                  👁️ View / Print
                                </button>
                              </td>
                            </tr>)}
                        </tbody>
                      </table>
                    </div>}
                </AppCard>
              </div>}

            {/* Pharmacy Bills Sub-View */}
            {billingSectionSubTab === 'pharmacy' && <AppCard className="p-0 overflow-hidden">
                {loadingBills ? <div className="p-10 text-center text-slate-500">
                    Loading pharmacy bills...
                  </div> : pharmacyBills.length === 0 ? <div className="p-10 text-center text-slate-500">
                    No pharmacy bills found.
                  </div> : <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-3 px-4">Pharmacy Bill #</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Total Amount</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-center">Receipt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pharmacyBills.map(pb => <tr key={pb.id} className="border-b border-slate-100">
                            <td className="py-3 px-4 font-bold text-slate-900">{pb.bill_number}</td>
                            <td className="py-3 px-4 text-slate-500">{pb.bill_date ? String(pb.bill_date).split('T')[0] : 'N/A'}</td>
                            <td className="py-3 px-4 font-extrabold text-slate-900">
                              ₹{parseFloat(pb.net_amount != null ? pb.net_amount : pb.total_amount || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge status={pb.payment_status} />
                            </td>
                            <td className="py-3 px-4 text-center">
                              {pb.payment_status !== 'COMPLETED' ? (
                                <button
                                  onClick={() => handlePayPharmacy(pb)}
                                  disabled={payingId === pb.id}
                                  className="py-1 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  {payingId === pb.id ? '⏳ Processing...' : '💳 Pay Online'}
                                </button>
                              ) : (
                                <button onClick={() => setActiveReceiptBillId(pb.id)} className="py-1.5 px-3 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-900 cursor-pointer">
                                  👁️ View Receipt
                                </button>
                              )}
                            </td>
                          </tr>)}
                      </tbody>
                    </table>
                  </div>}
              </AppCard>}
          </div>}

        {/* Tab 2: Patient Health Profile */}
        {activeTab === 'profile' && <div className="flex flex-col gap-5">
            {profileError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
                ⚠️ {profileError}
              </div>}

            <AppCard title="Patient Health Record & Profile" subtitle="Hospital Identification, Demographics, and Longitudinal Medical History">
              {loadingProfile ? <div className="p-10 text-center text-slate-500">
                  Loading your verified patient records...
                </div> : profile ? <div className="flex flex-col gap-6">
                  {/* UHID Banner */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg py-[18px] px-5 flex justify-between items-center flex-wrap gap-3">
                    <div>
                      <div className="text-xs text-accent font-semibold uppercase">
                        Hospital-Assigned UHID
                      </div>
                      <div className="text-xl font-extrabold text-blue-700 font-mono mt-0.5">
                        {profile.uhid}
                      </div>
                      <div className="text-xs text-blue-500 mt-1">
                        Registered at: <strong>{profile.hospital_name}</strong> ({profile.hospital_code})
                      </div>
                    </div>

                    <LightButton variant="secondary" onClick={() => setIsEditOpen(true)}>
                      ✏️ Edit Contact Info
                    </LightButton>
                  </div>

                  {/* Demographics Grid */}
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div>
                      <span className="text-xs text-slate-500">Full Name</span>
                      <div className="text-sm font-semibold text-slate-900">{profile.full_name}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Date of Birth / Age</span>
                      <div className="text-sm font-semibold text-slate-900">
                        {formatDate(profile.date_of_birth)} ({calculateAge(profile.date_of_birth)} yrs)
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Gender</span>
                      <div className="text-sm font-semibold text-slate-900">{profile.gender}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Blood Group</span>
                      <div>
                        <span className={"inline-block font-bold py-0.5 px-2 rounded text-xs" + " " + (profile.blood_group === 'UNKNOWN' ? "bg-slate-100" : "bg-red-100") + " " + (profile.blood_group === 'UNKNOWN' ? "text-slate-600" : "text-red-700")}>
                          {profile.blood_group}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Contact Phone</span>
                      <div className="text-sm font-semibold text-slate-900">{profile.phone}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Verified Email</span>
                      <div className="text-sm font-semibold text-slate-900">{profile.email || 'None'}</div>
                    </div>
                  </div>

                  {/* Address & Emergency Contact */}
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
                    <div className="border border-slate-200 p-4 rounded-lg">
                      <div className="text-xs font-bold text-slate-900 mb-2">
                        🏠 Residential Address
                      </div>
                      <div className="text-xs text-slate-700 leading-relaxed">
                        {profile.address || 'No residential address on file.'}
                      </div>
                      <div className="text-xs text-slate-500 mt-1.5">
                        {[profile.city_name, profile.state_name, profile.country_name, profile.postal_code].filter(Boolean).join(', ')}
                      </div>
                    </div>

                    <div className="border border-slate-200 p-4 rounded-lg">
                      <div className="text-xs font-bold text-slate-900 mb-2">
                        📞 Emergency Contact
                      </div>
                      <div className="text-xs text-slate-700">
                        <strong>Name:</strong> {profile.emergency_contact_name || 'Not provided'}
                      </div>
                      <div className="text-xs text-slate-700 mt-1">
                        <strong>Relation:</strong> {profile.emergency_contact_relation || '---'}
                      </div>
                      <div className="text-xs text-slate-700 mt-1">
                        <strong>Phone:</strong> {profile.emergency_contact_phone || '---'}
                      </div>
                    </div>
                  </div>
                </div> : null}
            </AppCard>

            <ChangePasswordCard mustChange={user?.mustChangePassword} onChangePassword={changePassword} />
          </div>}
        </main>
      </div>

      {/* Appointment Modals */}
      <BookAppointmentModal isOpen={isBookOpen} onClose={() => setIsBookOpen(false)} apiService={appointmentApi} onBooked={newApp => {
      setSuccessMsg(`Appointment booked successfully! Token #${newApp.tokenNumber} allocated on ${newApp.appointmentDate} at ${newApp.appointmentTime}.`);
      loadAppointments();
      setTimeout(() => setSuccessMsg(null), 6000);
    }} />

      <RescheduleAppointmentModal isOpen={!!rescheduleTarget} onClose={() => setRescheduleTarget(null)} appointment={rescheduleTarget} apiService={appointmentApi} onRescheduled={data => {
      setSuccessMsg(`Appointment rescheduled to ${data.newDate} at ${data.newTime} (New Token #${data.tokenNumber}).`);
      loadAppointments();
      setTimeout(() => setSuccessMsg(null), 6000);
    }} />

      <CancelAppointmentModal isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} appointment={cancelTarget} apiService={appointmentApi} onCancelled={() => {
      setSuccessMsg('Appointment cancelled successfully.');
      loadAppointments();
      setTimeout(() => setSuccessMsg(null), 5000);
    }} />

      <ViewAppointmentModal isOpen={!!viewAppId} onClose={() => setViewAppId(null)} appointmentId={viewAppId} apiService={appointmentApi} laboratoryApi={laboratoryApi} />

      {/* Lab Report Viewer Modal */}
      <ViewPatientLabReportModal isOpen={!!activeLabReportId} onClose={() => setActiveLabReportId(null)} reportId={activeLabReportId} laboratoryApi={laboratoryApi} />

      {/* Edit Profile Modal */}
      {isEditOpen && <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[90%] max-w-[500px] shadow-lg">
            <h3 className="mb-4 text-lg text-slate-900">
              Edit Contact Information
            </h3>

            <form onSubmit={handleEditSubmit}>
              <div className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input type="tel" required value={editForm.phone} onChange={e => setEditForm(p => ({
                ...p,
                phone: e.target.value
              }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Address
                  </label>
                  <textarea rows={2} value={editForm.address} onChange={e => setEditForm(p => ({
                ...p,
                address: e.target.value
              }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border resize-y" />
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <label className="block text-xs font-semibold text-slate-900 mb-2">
                    Emergency Contact Details
                  </label>
                  <div className="flex flex-col gap-2.5">
                    <input type="text" placeholder="Contact Name" value={editForm.emergencyContactName} onChange={e => setEditForm(p => ({
                  ...p,
                  emergencyContactName: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    <input type="text" placeholder="Relationship (e.g. Father, Spouse)" value={editForm.emergencyContactRelation} onChange={e => setEditForm(p => ({
                  ...p,
                  emergencyContactRelation: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    <input type="tel" placeholder="Emergency Phone" value={editForm.emergencyContactPhone} onChange={e => setEditForm(p => ({
                  ...p,
                  emergencyContactPhone: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 mt-3">
                  <LightButton variant="secondary" onClick={() => setIsEditOpen(false)} disabled={saving}>
                    Cancel
                  </LightButton>
                  <LightButton variant="primary" type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Updates'}
                  </LightButton>
                </div>
              </div>
            </form>
          </div>
        </div>}

      {/* Pharmacy Receipt Modal */}
      <ViewPharmacyReceiptModal isOpen={!!activeReceiptBillId} onClose={() => setActiveReceiptBillId(null)} billId={activeReceiptBillId} pharmacyApi={pharmacyApi} />

      {/* Consultation Receipt Modal (Task 18) */}
      <ViewConsultationReceiptModal isOpen={!!activeConsultationReceiptId} onClose={() => setActiveConsultationReceiptId(null)} billId={activeConsultationReceiptId} billingApi={billingApi} />

      {/* Inpatient Admission Modal */}
      <ViewPatientAdmissionModal isOpen={!!activeAdmissionId} onClose={() => setActiveAdmissionId(null)} admissionId={activeAdmissionId} admissionApi={admissionApi} />
    </div>
  );
}