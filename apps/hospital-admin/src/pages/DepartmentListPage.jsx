import React, { useState, useEffect, useMemo } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
import { useAuth } from '../context/AuthContext.jsx';
import { createDepartmentApiService } from '../api/departmentApi.js';
import { AssignDepartmentModal } from '../components/AssignDepartmentModal.jsx';
import { EditDepartmentModal } from '../components/EditDepartmentModal.jsx';
import { ViewDepartmentModal } from '../components/ViewDepartmentModal.jsx';
import { ConfirmDepartmentStatusModal } from '../components/ConfirmDepartmentStatusModal.jsx';
export default function DepartmentListPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const apiService = useMemo(() => createDepartmentApiService(apiUrl, token), [apiUrl, token]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  });

  // Modals
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [viewDepartmentId, setViewDepartmentId] = useState(null);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [statusDepartment, setStatusDepartment] = useState(null);
  const loadDepartments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getHospitalDepartments({
        search,
        status: statusFilter,
        page,
        limit: 10
      });
      setDepartments(res.data.departments || []);
      setPagination(res.data.pagination || {
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message || 'Failed to retrieve hospital departments');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadDepartments();
  }, [search, statusFilter, page]);
  const showNotification = msg => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };
  const handleDepartmentAssigned = newDept => {
    showNotification(`Department "${newDept.display_name || newDept.global_name}" assigned successfully.`);
    loadDepartments();
  };
  const handleDepartmentUpdated = updatedDept => {
    showNotification(`Department "${updatedDept.display_name || updatedDept.global_name}" settings updated.`);
    loadDepartments();
  };
  const handleStatusChanged = (id, newActive) => {
    showNotification(`Department ${newActive ? 'activated' : 'deactivated'} successfully.`);
    loadDepartments();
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
              Department Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Assign and configure hospital clinical departments from the Global Department Master
            </p>
          </div>

          <LightButton variant="primary" onClick={() => setIsAssignOpen(true)}>
            + Assign Department
          </LightButton>
        </div>

        {/* Filter Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3.5 flex-wrap">
          <div className="flex-1 min-w-60">
            <input type="text" placeholder="Search by department name or code..." value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border bg-slate-50" />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Status:</span>
            <select value={statusFilter} onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }} className="py-2 px-3 rounded-md border border-slate-300 text-sm bg-white">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          {(search || statusFilter !== 'ALL') && <button onClick={() => {
          setSearch('');
          setStatusFilter('ALL');
          setPage(1);
        }} className="bg-transparent border-0 text-primary text-xs font-medium cursor-pointer py-1 px-2">
              Reset Filters
            </button>}

          <div className="ml-auto text-xs text-slate-500">
            Total: <strong>{pagination.total}</strong> {pagination.total === 1 ? 'department' : 'departments'}
          </div>
        </div>
      </AppCard>

      {/* Main Table Card */}
      <AppCard className="p-0 overflow-hidden">
        {loading ? <div className="text-center py-15 px-0 text-slate-500">
            <div className="text-base font-medium">Loading hospital departments...</div>
            <div className="text-xs mt-1">Querying tenant configuration</div>
          </div> : error ? <div className="py-10 px-6 text-center">
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 max-w-[500px] mx-auto mb-4 text-sm">
              {error}
            </div>
            <LightButton variant="secondary" onClick={loadDepartments}>
              Retry Connection
            </LightButton>
          </div> : departments.length === 0 ? <div className="text-center py-15 px-6 text-slate-500">
            <div className="w-12 h-12 rounded-full bg-slate-100 inline-flex items-center justify-center text-2xl mb-3">
              🩺
            </div>
            <h3 className="mb-1.5 text-base font-semibold text-slate-900">
              No Departments Found
            </h3>
            <p className="mb-4 text-sm">
              {search || statusFilter !== 'ALL' ? 'No departments matched your search and filter criteria.' : 'No departments have been assigned to your hospital yet. Select from the Global Department Master to get started.'}
            </p>
            <LightButton variant="primary" onClick={() => setIsAssignOpen(true)}>
              + Assign First Department
            </LightButton>
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-[18px]">Department Name & Code</th>
                  <th className="py-3 px-[18px]">Global Master Reference</th>
                  <th className="py-3 px-[18px]">Description / Notes</th>
                  <th className="py-3 px-[18px]">Operational Status</th>
                  <th className="py-3 px-[18px]">Assigned Date</th>
                  <th className="py-3 px-[18px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((dept, idx) => {
              const isEven = idx % 2 === 0;
              return <tr key={dept.id} className={"border-b border-slate-200" + " " + (isEven ? "bg-white" : "bg-slate-50")}>
                      {/* Name & Code */}
                      <td className="py-3.5 px-[18px]">
                        <div className="font-semibold text-slate-900 text-sm">
                          {dept.display_name}
                        </div>
                        <div className="flex items-center gap-1.5 mt-[3px]">
                          <span className="bg-blue-50 text-blue-700 py-[1px] px-1.5 rounded text-[11px] font-semibold font-mono">
                            {dept.global_code}
                          </span>
                          {dept.custom_name && <span className="text-[11px] text-primary-700">
                              (Custom Display Name)
                            </span>}
                        </div>
                      </td>

                      {/* Global Reference */}
                      <td className="py-3.5 px-[18px] text-slate-700">
                        <div className="font-medium">{dept.global_name}</div>
                        <div className="text-[11px] text-slate-500">Master Code: {dept.global_code}</div>
                      </td>

                      {/* Description / Notes */}
                      <td className="py-3.5 px-[18px] text-slate-600 max-w-[280px]">
                        <div title={dept.description || dept.global_description || ''} className="overflow-hidden truncate whitespace-nowrap">
                          {dept.description || dept.global_description || '—'}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-[18px]">
                        <StatusBadge status={dept.is_active ? 'active' : 'neutral'} label={dept.is_active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>

                      {/* Assigned Date */}
                      <td className="py-3.5 px-[18px] text-slate-500 text-xs whitespace-nowrap">
                        {formatDate(dept.created_at)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-[18px] text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" title="View Department Details" onClick={() => setViewDepartmentId(dept.id)} className="py-[5px] px-2.5 text-xs rounded border border-slate-300 bg-white text-slate-700 cursor-pointer font-medium">
                            View
                          </button>

                          <button type="button" title="Edit Hospital Department Settings" onClick={() => setEditingDepartment(dept)} className="py-[5px] px-2.5 text-xs rounded border border-slate-300 bg-white text-slate-700 cursor-pointer font-medium">
                            Edit
                          </button>

                          <button type="button" title={dept.is_active ? 'Deactivate Department' : 'Activate Department'} onClick={() => setStatusDepartment(dept)} className={"py-[5px] px-2.5 text-xs rounded cursor-pointer font-medium" + " " + (dept.is_active ? "border border-red-200" : "border border-green-200") + " " + (dept.is_active ? "bg-red-50" : "bg-green-50") + " " + (dept.is_active ? "text-red-800" : "text-green-800")}>
                            {dept.is_active ? 'Deactivate' : 'Activate'}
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
      <AssignDepartmentModal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} onAssigned={handleDepartmentAssigned} apiService={apiService} />

      <EditDepartmentModal isOpen={Boolean(editingDepartment)} onClose={() => setEditingDepartment(null)} department={editingDepartment} onUpdated={handleDepartmentUpdated} apiService={apiService} />

      <ViewDepartmentModal isOpen={Boolean(viewDepartmentId)} onClose={() => setViewDepartmentId(null)} departmentId={viewDepartmentId} onEdit={dept => {
      setViewDepartmentId(null);
      setEditingDepartment(dept);
    }} apiService={apiService} />

      <ConfirmDepartmentStatusModal isOpen={Boolean(statusDepartment)} onClose={() => setStatusDepartment(null)} department={statusDepartment} onStatusChanged={handleStatusChanged} apiService={apiService} />
    </div>;
}