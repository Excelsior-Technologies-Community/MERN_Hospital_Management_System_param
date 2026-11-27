import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createAppointmentApiService } from '../api/appointmentApi.js';
export default function AppointmentListPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('');
  const [docFilter, setDocFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  // Selected appointment for details
  const [selectedApp, setSelectedApp] = useState(null);
  const appointmentApi = createAppointmentApiService(apiUrl, token);
  const todayStr = new Date().toISOString().split('T')[0];
  const loadMeta = async () => {
    try {
      const res = await appointmentApi.getMeta();
      setDepartments(res.data.departments || []);
      setDoctors(res.data.doctors || []);
    } catch (err) {
      console.error(err);
    }
  };
  const loadAppointments = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);
      const res = await appointmentApi.getAppointments({
        page,
        limit: 10,
        status: statusFilter,
        departmentId: deptFilter,
        doctorId: docFilter,
        date: dateFilter,
        search
      });
      setAppointments(res.data.appointments || []);
      setPagination(res.data.pagination || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (token) {
      loadMeta();
      loadAppointments(1);
    }
  }, [apiUrl, token, statusFilter, deptFilter, docFilter, dateFilter]);
  const handleSearch = e => {
    e.preventDefault();
    loadAppointments(1);
  };
  const handleConfirm = async app => {
    try {
      await appointmentApi.confirmAppointment(app.id);
      setSuccessMsg(`Appointment #${app.id} for ${app.patient_name} confirmed.`);
      loadAppointments(pagination.page);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleCheckIn = async app => {
    try {
      await appointmentApi.updateStatus(app.id, 'IN_WAITING');
      setSuccessMsg(`Patient ${app.patient_name} marked as IN_WAITING.`);
      loadAppointments(pagination.page);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleCancel = async app => {
    const reason = window.prompt(`Enter cancellation reason for ${app.patient_name}:`);
    if (reason === null) return;
    try {
      await appointmentApi.cancelAppointment(app.id, {
        reason
      });
      setSuccessMsg(`Appointment #${app.id} cancelled.`);
      loadAppointments(pagination.page);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setError(err.message);
    }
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
  return <div className="flex flex-col gap-5">
      <AppCard title="Hospital Appointment Directory" subtitle="Tenant-Scoped Patient Bookings, Doctor Consultation Slots & OPD Queues">
        {successMsg && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm mb-4">
            ✅ {successMsg}
          </div>}
        {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm mb-4">
            ⚠️ {error}
          </div>}

        {/* Filter Controls Bar */}
        <div className="flex gap-2.5 flex-wrap items-center mb-[18px]">
          {/* Status Select */}
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="IN_WAITING">IN_WAITING</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="REJECTED">REJECTED</option>
          </select>

          {/* Department Select */}
          <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>
                {d.name}
              </option>)}
          </select>

          {/* Doctor Select */}
          <select value={docFilter} onChange={e => setDocFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
            <option value="">All Doctors</option>
            {doctors.map(doc => <option key={doc.id} value={doc.id}>
                {doc.full_name}
              </option>)}
          </select>

          {/* Date Input */}
          <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="py-[7px] px-2.5 rounded-md border border-slate-300 text-xs" />

          <button onClick={() => setDateFilter(dateFilter === todayStr ? '' : todayStr)} className={"py-2 px-3 rounded-md border border-slate-300 text-xs cursor-pointer" + " " + (dateFilter === todayStr ? "bg-primary" : "bg-white") + " " + (dateFilter === todayStr ? "text-white" : "text-slate-700") + " " + (dateFilter === todayStr ? "font-semibold" : "font-medium")}>
            Today
          </button>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="flex gap-1.5 flex-1 min-w-55">
            <input type="text" placeholder="Search patient, doctor, UHID..." value={search} onChange={e => setSearch(e.target.value)} className="w-full py-[7px] px-3 rounded-md border border-slate-300 text-xs" />
            <LightButton variant="secondary" size="small" type="submit">
              Search
            </LightButton>
          </form>
        </div>

        {/* Appointments Table */}
        {loading ? <div className="p-10 text-center text-slate-500">
            Loading hospital appointments...
          </div> : appointments.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-2">🗓️</div>
            <div className="text-base font-semibold text-slate-900 mb-1">
              No appointments found
            </div>
            <div className="text-xs text-slate-500">
              No appointments match the selected filters for your hospital.
            </div>
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                  <th className="py-3 px-3.5">Token</th>
                  <th className="py-3 px-3.5">Patient & UHID</th>
                  <th className="py-3 px-3.5">Doctor & Dept</th>
                  <th className="py-3 px-3.5">Scheduled For</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5">Fee & Billing</th>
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
                        {app.payment_status || 'PENDING'}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex gap-1.5 items-center">
                        {app.status === 'PENDING' && <LightButton variant="primary" size="small" onClick={() => handleConfirm(app)}>
                            Accept
                          </LightButton>}

                        {app.status === 'CONFIRMED' && <LightButton variant="primary" size="small" onClick={() => handleCheckIn(app)}>
                            Check-In
                          </LightButton>}

                        {['PENDING', 'CONFIRMED', 'IN_WAITING'].includes(app.status) && <LightButton variant="danger" size="small" onClick={() => handleCancel(app)}>
                            ✕ Cancel
                          </LightButton>}

                        <LightButton variant="secondary" size="small" onClick={() => setSelectedApp(app)}>
                          View
                        </LightButton>
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>}

        {/* Pagination */}
        {pagination.totalPages > 1 && <div className="flex justify-between items-center pt-4 mt-4 border-t border-slate-200 text-xs text-slate-500">
            <div>
              Showing {appointments.length} of {pagination.total} appointments (Page {pagination.page} of {pagination.totalPages})
            </div>
            <div className="flex gap-2">
              <LightButton variant="secondary" size="small" disabled={pagination.page <= 1} onClick={() => loadAppointments(pagination.page - 1)}>
                Previous
              </LightButton>
              <LightButton variant="secondary" size="small" disabled={pagination.page >= pagination.totalPages} onClick={() => loadAppointments(pagination.page + 1)}>
                Next
              </LightButton>
            </div>
          </div>}
      </AppCard>

      {/* Appointment Drawer/Modal */}
      {selectedApp && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-lg flex flex-col shadow-2xl overflow-hidden">
            <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                Appointment Reference #{selectedApp.id}
              </h3>
              <button onClick={() => setSelectedApp(null)} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
                ✕
              </button>
            </div>

            <div className="p-6 flex flex-col gap-3.5 text-sm">
              <div className="flex justify-between items-center bg-blue-50 p-3 rounded-lg">
                <div>
                  <div className="text-[11px] text-accent font-bold">TOKEN NUMBER</div>
                  <div className="text-2xl font-extrabold text-blue-700">#{selectedApp.token_number}</div>
                </div>
                <StatusBadge status={getStatusBadgeVariant(selectedApp.status)} label={selectedApp.status} />
              </div>

              <div><strong>Patient:</strong> {selectedApp.patient_name} (UHID: {selectedApp.uhid})</div>
              <div><strong>Doctor:</strong> {selectedApp.doctor_name} ({selectedApp.department_name})</div>
              <div><strong>Scheduled For:</strong> {String(selectedApp.appointment_date).split('T')[0]} at {selectedApp.appointment_time}</div>
              <div><strong>Booked Via:</strong> {selectedApp.booked_via}</div>
              <div><strong>Consultation Fee:</strong> ₹{selectedApp.consultation_fee} (Payment: {selectedApp.payment_status || 'PENDING'})</div>
              {selectedApp.reason_for_visit && <div><strong>Reason for visit:</strong> {selectedApp.reason_for_visit}</div>}
              {selectedApp.cancellation_reason && <div className="text-red-800"><strong>Cancellation Reason:</strong> {selectedApp.cancellation_reason}</div>}

              <div className="flex justify-end mt-2.5">
                <LightButton variant="secondary" onClick={() => setSelectedApp(null)}>
                  Close
                </LightButton>
              </div>
            </div>
          </div>
        </div>}
    </div>;
}