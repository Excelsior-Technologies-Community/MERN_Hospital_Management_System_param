import React, { useState, useEffect, useMemo } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createStaffApiService } from '../api/staffApi.js';
import { AddStaffModal } from '../components/AddStaffModal.jsx';
import { EditStaffModal } from '../components/EditStaffModal.jsx';
import { ViewStaffModal } from '../components/ViewStaffModal.jsx';
import { ConfirmStaffStatusModal } from '../components/ConfirmStaffStatusModal.jsx';
export default function StaffListPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const apiService = useMemo(() => createStaffApiService(apiUrl, token), [apiUrl, token]);
  const [staffList, setStaffList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffTypes, setStaffTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [staffTypeFilter, setStaffTypeFilter] = useState('ALL');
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
  const [viewStaffId, setViewStaffId] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [statusStaff, setStatusStaff] = useState(null);

  // Load metadata for filters on mount
  useEffect(() => {
    async function loadMeta() {
      try {
        const meta = await apiService.getStaffMeta();
        setDepartments(meta.departments || []);
        setStaffTypes(meta.staffTypes || []);
      } catch (err) {
        console.error('Failed to load filter metadata:', err);
      }
    }
    loadMeta();
  }, [apiService]);
  const loadStaff = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getStaff({
        search,
        departmentId: departmentFilter,
        staffType: staffTypeFilter,
        status: statusFilter,
        page,
        limit: 10
      });
      setStaffList(res.data.staff || []);
      setPagination(res.data.pagination || {
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message || 'Failed to retrieve staff members');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadStaff();
  }, [search, departmentFilter, staffTypeFilter, statusFilter, page]);
  const showNotification = msg => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };
  const handleStaffCreated = newStaff => {
    showNotification(`Staff member ${newStaff.full_name} account created successfully.`);
    loadStaff();
  };
  const handleStaffUpdated = updatedStaff => {
    showNotification(`Staff member ${updatedStaff.full_name} profile updated.`);
    loadStaff();
  };
  const handleStatusChanged = (id, newActive) => {
    showNotification(`Staff account ${newActive ? 'activated' : 'deactivated'} successfully.`);
    loadStaff();
  };
  const getStaffTypeBadge = type => {
    switch (type) {
      case 'NURSE':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-blue-50 text-blue-700">Nurse</span>;
      case 'PHARMACIST':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-purple-50 text-purple-700">Pharmacist</span>;
      case 'LAB_TECHNICIAN':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-700">Lab Technician</span>;
      case 'RECEPTIONIST':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-amber-50 text-amber-700">Receptionist</span>;
      case 'ACCOUNTANT':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-red-50 text-red-700">Accountant</span>;
      default:
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-600">Other</span>;
    }
  };
  return <div className="flex flex-col gap-5">
      {/* Toast Notification */}
      {successMessage && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>✅</span>
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="bg-transparent border-0 text-emerald-800 cursor-pointer text-base">
            ✕
          </button>
        </div>}

      {/* Main Card */}
      <AppCard>
        {/* Header Section */}
        <div className="flex justify-between items-center mb-5 flex-wrap gap-3">
          <div>
            <h2 className="m-0 text-xl font-bold text-slate-900">
              Hospital Staff Management
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage nursing, pharmacy, laboratory, front desk, and administrative staff accounts.
            </p>
          </div>
          <LightButton variant="primary" onClick={() => setIsAddOpen(true)}>
            + Add Staff Member
          </LightButton>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex gap-3 mb-5 flex-wrap items-center">
          {/* Search Input */}
          <div className="flex-1 min-w-60">
            <input type="text" placeholder="Search by staff name, email, or employee code..." value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm outline-none box-border" />
          </div>

          {/* Department Filter */}
          <div className="min-w-45">
            <select value={departmentFilter} onChange={e => {
            setDepartmentFilter(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none">
              <option value="ALL">All Departments</option>
              {departments.map(dept => <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>)}
            </select>
          </div>

          {/* Staff Type Filter */}
          <div className="min-w-40">
            <select value={staffTypeFilter} onChange={e => {
            setStaffTypeFilter(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none">
              <option value="ALL">All Staff Types</option>
              {staffTypes.map(t => <option key={t.value} value={t.value}>
                  {t.label}
                </option>)}
            </select>
          </div>

          {/* Status Filter */}
          <div className="min-w-35">
            <select value={statusFilter} onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>
        </div>

        {/* Error Alert */}
        {error && <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 mb-5 flex items-center justify-between">
            <span>⚠️ {error}</span>
            <LightButton variant="secondary" onClick={loadStaff}>
              Retry
            </LightButton>
          </div>}

        {/* Table Content */}
        {loading ? <div className="p-15 text-center text-slate-500">
            Loading hospital staff roster...
          </div> : staffList.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-3">👥</div>
            <h4 className="mb-1.5 text-base font-semibold text-slate-900">
              No Staff Members Found
            </h4>
            <p className="mb-4 text-xs text-slate-500">
              {search || departmentFilter !== 'ALL' || staffTypeFilter !== 'ALL' || statusFilter !== 'ALL' ? 'No staff members match the selected filters. Try clearing or relaxing search criteria.' : 'No operational staff accounts have been provisioned for your hospital yet.'}
            </p>
            {search || departmentFilter !== 'ALL' || staffTypeFilter !== 'ALL' || statusFilter !== 'ALL' ? <LightButton variant="secondary" onClick={() => {
          setSearch('');
          setDepartmentFilter('ALL');
          setStaffTypeFilter('ALL');
          setStatusFilter('ALL');
        }}>
                Reset Filters
              </LightButton> : <LightButton variant="primary" onClick={() => setIsAddOpen(true)}>
                + Provision First Staff Member
              </LightButton>}
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-slate-200 text-slate-600 text-xs uppercase">
                  <th className="py-3 px-3.5">Staff Member</th>
                  <th className="py-3 px-3.5">Employee Code</th>
                  <th className="py-3 px-3.5">Department</th>
                  <th className="py-3 px-3.5">Designation</th>
                  <th className="py-3 px-3.5">Role Type</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map(member => <tr key={member.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                    {/* Name & Email */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{member.full_name}</div>
                      <div className="text-xs text-slate-500">{member.email}</div>
                    </td>

                    {/* Employee Code */}
                    <td className="py-3 px-3.5">
                      <span className="font-mono text-xs font-semibold bg-slate-100 py-[3px] px-1.5 rounded text-slate-700">
                        {member.employee_code}
                      </span>
                    </td>

                    {/* Department */}
                    <td className="py-3 px-3.5 text-slate-700">
                      {member.department_name}
                    </td>

                    {/* Designation */}
                    <td className="py-3 px-3.5 text-slate-500">
                      {member.designation_title || 'General Staff'}
                    </td>

                    {/* Staff Type */}
                    <td className="py-3 px-3.5">
                      {getStaffTypeBadge(member.staff_type)}
                    </td>

                    {/* Account Status */}
                    <td className="py-3 px-3.5">
                      <StatusBadge status={member.account_status} />
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <LightButton variant="secondary" size="small" onClick={() => setViewStaffId(member.id)}>
                          View
                        </LightButton>
                        <LightButton variant="secondary" size="small" onClick={() => setEditingStaff(member)}>
                          Edit
                        </LightButton>
                        <LightButton variant={member.account_status === 'ACTIVE' ? 'danger' : 'success'} size="small" onClick={() => setStatusStaff(member)}>
                          {member.account_status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </LightButton>
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && <div className="flex justify-between items-center pt-4 mt-4 border-t border-slate-200 text-xs text-slate-500">
                <div>
                  Showing {staffList.length} of {pagination.total} staff members (Page {pagination.page} of{' '}
                  {pagination.totalPages})
                </div>
                <div className="flex gap-2">
                  <LightButton variant="secondary" size="small" disabled={pagination.page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                    ← Previous
                  </LightButton>
                  <LightButton variant="secondary" size="small" disabled={pagination.page >= pagination.totalPages} onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}>
                    Next →
                  </LightButton>
                </div>
              </div>}
          </div>}
      </AppCard>

      {/* Add Staff Modal */}
      <AddStaffModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} onCreated={handleStaffCreated} apiService={apiService} />

      {/* View Staff Modal */}
      <ViewStaffModal isOpen={Boolean(viewStaffId)} onClose={() => setViewStaffId(null)} staffId={viewStaffId} apiService={apiService} onEditClick={member => setEditingStaff(member)} />

      {/* Edit Staff Modal */}
      <EditStaffModal isOpen={Boolean(editingStaff)} onClose={() => setEditingStaff(null)} staff={editingStaff} onUpdated={handleStaffUpdated} apiService={apiService} />

      {/* Status Confirmation Modal */}
      <ConfirmStaffStatusModal isOpen={Boolean(statusStaff)} onClose={() => setStatusStaff(null)} staff={statusStaff} onStatusChanged={handleStatusChanged} apiService={apiService} />
    </div>;
}