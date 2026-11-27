import React, { useState, useEffect, useMemo } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { formatCurrency } from '@hms/shared-utils';
import { useAuth } from '../context/AuthContext.jsx';
import { createDoctorApiService } from '../api/doctorApi.js';
import { AddDoctorModal } from '../components/AddDoctorModal.jsx';
import { EditDoctorModal } from '../components/EditDoctorModal.jsx';
import { ViewDoctorModal } from '../components/ViewDoctorModal.jsx';
import { ConfirmDoctorStatusModal } from '../components/ConfirmDoctorStatusModal.jsx';
export default function DoctorListPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const apiService = useMemo(() => createDoctorApiService(apiUrl, token), [apiUrl, token]);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  });

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewDoctorId, setViewDoctorId] = useState(null);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [statusDoctor, setStatusDoctor] = useState(null);

  // Load department filter options once on mount
  useEffect(() => {
    async function loadMeta() {
      try {
        const meta = await apiService.getDoctorMeta();
        setDepartments(meta.departments || []);
      } catch (err) {
        console.error('Failed to load filter metadata:', err);
      }
    }
    loadMeta();
  }, [apiService]);
  const loadDoctors = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getDoctors({
        search,
        departmentId: departmentFilter,
        status: statusFilter,
        page,
        limit: 10
      });
      setDoctors(res.data.doctors || []);
      setPagination(res.data.pagination || {
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message || 'Failed to retrieve doctors');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadDoctors();
  }, [search, departmentFilter, statusFilter, page]);
  const showNotification = msg => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };
  const handleDoctorCreated = newDoc => {
    showNotification(`Doctor Dr. ${newDoc.full_name} account created successfully.`);
    loadDoctors();
  };
  const handleDoctorUpdated = updatedDoc => {
    showNotification(`Doctor Dr. ${updatedDoc.full_name} profile updated.`);
    loadDoctors();
  };
  const handleStatusChanged = (id, newActive) => {
    showNotification(`Doctor account ${newActive ? 'activated' : 'deactivated'} successfully.`);
    loadDoctors();
  };
  return <div className="flex flex-col gap-5">
      {/* Toast Notification */}
      {successMessage && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-[18px] text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <span className="font-bold">✓</span>
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="bg-transparent border-0 text-emerald-800 cursor-pointer text-base">
            ×
          </button>
        </div>}

      {/* Page Header Card */}
      <AppCard className="py-5 px-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="m-0 text-2xl font-bold text-slate-900 tracking-tight">
              Doctor Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create clinical accounts, configure department affiliations, and manage doctor profiles
            </p>
          </div>

          <LightButton variant="primary" onClick={() => setIsAddOpen(true)}>
            + Add New Doctor
          </LightButton>
        </div>

        {/* Filter Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3 flex-wrap">
          <div className="flex-1 min-w-55">
            <input type="text" placeholder="Search by name, email, license, or specialization..." value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border bg-slate-50" />
          </div>

          {/* Department Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Dept:</span>
            <select value={departmentFilter} onChange={e => {
            setDepartmentFilter(e.target.value);
            setPage(1);
          }} className="py-2 px-3 rounded-md border border-slate-300 text-sm bg-white">
              <option value="ALL">All Departments</option>
              {departments.map(d => <option key={d.id} value={d.id}>
                  {d.name}
                </option>)}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Status:</span>
            <select value={statusFilter} onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }} className="py-2 px-3 rounded-md border border-slate-300 text-sm bg-white">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE Account</option>
              <option value="INACTIVE">INACTIVE Account</option>
              <option value="AVAILABLE">AVAILABLE (On Duty)</option>
              <option value="BUSY">BUSY (Consulting)</option>
              <option value="ON_LEAVE">ON LEAVE</option>
            </select>
          </div>

          {(search || departmentFilter !== 'ALL' || statusFilter !== 'ALL') && <button onClick={() => {
          setSearch('');
          setDepartmentFilter('ALL');
          setStatusFilter('ALL');
          setPage(1);
        }} className="bg-transparent border-0 text-primary text-xs font-medium cursor-pointer py-1 px-2">
              Reset Filters
            </button>}

          <div className="ml-auto text-xs text-slate-500">
            Total: <strong>{pagination.total}</strong> {pagination.total === 1 ? 'doctor' : 'doctors'}
          </div>
        </div>
      </AppCard>

      {/* Main Table Card */}
      <AppCard className="p-0 overflow-hidden">
        {loading ? <div className="text-center py-15 px-0 text-slate-500">
            <div className="text-base font-medium">Loading doctor roster...</div>
            <div className="text-xs mt-1">Querying tenant clinical profiles</div>
          </div> : error ? <div className="py-10 px-6 text-center">
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 max-w-[500px] mx-auto mb-4 text-sm">
              {error}
            </div>
            <LightButton variant="secondary" onClick={loadDoctors}>
              Retry Connection
            </LightButton>
          </div> : doctors.length === 0 ? <div className="text-center py-15 px-6 text-slate-500">
            <div className="w-12 h-12 rounded-full bg-slate-100 inline-flex items-center justify-center text-2xl mb-3">
              👨‍⚕️
            </div>
            <h3 className="mb-1.5 text-base font-semibold text-slate-900">
              No Doctors Found
            </h3>
            <p className="mb-4 text-sm">
              {search || departmentFilter !== 'ALL' || statusFilter !== 'ALL' ? 'No doctors matched your search and filter criteria.' : 'No doctors have been registered for your hospital yet.'}
            </p>
            <LightButton variant="primary" onClick={() => setIsAddOpen(true)}>
              + Add First Doctor
            </LightButton>
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-[18px]">Doctor Name & Credentials</th>
                  <th className="py-3 px-[18px]">Department & Designation</th>
                  <th className="py-3 px-[18px]">Specialization</th>
                  <th className="py-3 px-[18px]">Medical License</th>
                  <th className="py-3 px-[18px]">OPD Fee</th>
                  <th className="py-3 px-[18px]">Account Status</th>
                  <th className="py-3 px-[18px]">Clinical Status</th>
                  <th className="py-3 px-[18px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc, idx) => {
              const isEven = idx % 2 === 0;
              return <tr key={doc.id} className={"border-b border-slate-200" + " " + (isEven ? "bg-white" : "bg-slate-50")}>
                      {/* Name & Contact */}
                      <td className="py-3.5 px-[18px]">
                        <div className="font-semibold text-slate-900 text-sm">
                          Dr. {doc.full_name}
                        </div>
                        <div className="text-slate-500 text-xs mt-0.5">
                          {doc.email}
                        </div>
                        {doc.phone && <div className="text-slate-400 text-[11px] mt-[1px]">
                            {doc.phone}
                          </div>}
                      </td>

                      {/* Department & Designation */}
                      <td className="py-3.5 px-[18px]">
                        <div className="font-medium text-slate-800">{doc.department_name}</div>
                        <div className="text-xs text-primary mt-0.5">
                          {doc.designation_title || 'General Doctor'}
                        </div>
                      </td>

                      {/* Specialization & Qualification */}
                      <td className="py-3.5 px-[18px]">
                        <div className="text-slate-700 font-medium">{doc.specialization}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {doc.qualification}
                        </div>
                      </td>

                      {/* License */}
                      <td className="py-3.5 px-[18px]">
                        <span className="bg-slate-100 text-slate-700 py-0.5 px-2 rounded text-xs font-mono font-semibold">
                          {doc.medical_license_number}
                        </span>
                      </td>

                      {/* Fee */}
                      <td className="py-3.5 px-[18px] font-semibold text-slate-900">
                        {formatCurrency(doc.consultation_fee)}
                      </td>

                      {/* Account Status */}
                      <td className="py-3.5 px-[18px]">
                        <StatusBadge status={doc.account_status === 'ACTIVE' ? 'active' : 'neutral'} label={doc.account_status} />
                      </td>

                      {/* Availability Status */}
                      <td className="py-3.5 px-[18px]">
                        <StatusBadge status={doc.availability_status === 'AVAILABLE' ? 'active' : doc.availability_status === 'BUSY' ? 'warning' : 'neutral'} label={doc.availability_status} />
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-[18px] text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" title="View Doctor Details" onClick={() => setViewDoctorId(doc.id)} className="py-[5px] px-2.5 text-xs rounded border border-slate-300 bg-white text-slate-700 cursor-pointer font-medium">
                            View
                          </button>

                          <button type="button" title="Edit Doctor Profile" onClick={() => setEditingDoctor(doc)} className="py-[5px] px-2.5 text-xs rounded border border-slate-300 bg-white text-slate-700 cursor-pointer font-medium">
                            Edit
                          </button>

                          <button type="button" title={doc.account_status === 'ACTIVE' ? 'Deactivate Doctor Account' : 'Activate Doctor Account'} onClick={() => setStatusDoctor(doc)} className={"py-[5px] px-2.5 text-xs rounded cursor-pointer font-medium" + " " + (doc.account_status === 'ACTIVE' ? "border border-red-200" : "border border-green-200") + " " + (doc.account_status === 'ACTIVE' ? "bg-red-50" : "bg-green-50") + " " + (doc.account_status === 'ACTIVE' ? "text-red-800" : "text-green-800")}>
                            {doc.account_status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>;
            })}
              </tbody>
            </table>
          </div>}

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && <div className="py-3.5 px-5 border-t border-slate-200 flex items-center justify-between bg-slate-50 text-xs text-slate-500">
            <div>
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> (
              {pagination.total} total)
            </div>

            <div className="flex gap-2">
              <LightButton variant="secondary" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} className="py-1 px-3 text-xs">
                Previous
              </LightButton>
              <LightButton variant="secondary" disabled={page >= pagination.totalPages} onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} className="py-1 px-3 text-xs">
                Next
              </LightButton>
            </div>
          </div>}
      </AppCard>

      {/* Modals */}
      <AddDoctorModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} onCreated={handleDoctorCreated} apiService={apiService} />

      <EditDoctorModal isOpen={Boolean(editingDoctor)} onClose={() => setEditingDoctor(null)} doctor={editingDoctor} onUpdated={handleDoctorUpdated} apiService={apiService} />

      <ViewDoctorModal isOpen={Boolean(viewDoctorId)} onClose={() => setViewDoctorId(null)} doctorId={viewDoctorId} onEdit={doc => {
      setViewDoctorId(null);
      setEditingDoctor(doc);
    }} apiService={apiService} />

      <ConfirmDoctorStatusModal isOpen={Boolean(statusDoctor)} onClose={() => setStatusDoctor(null)} doctor={statusDoctor} onStatusChanged={handleStatusChanged} apiService={apiService} />
    </div>;
}