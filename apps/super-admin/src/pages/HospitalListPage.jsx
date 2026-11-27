import React, { useState, useEffect, useMemo } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
import { useAuth } from '../context/AuthContext.jsx';
import { createHospitalApiService } from '../api/hospitalApi.js';
import { HospitalCreateModal } from '../components/HospitalCreateModal.jsx';
import { HospitalEditModal } from '../components/HospitalEditModal.jsx';
import { HospitalViewModal } from '../components/HospitalViewModal.jsx';
import { AssignAdminModal } from '../components/AssignAdminModal.jsx';
import { ConfirmStatusModal } from '../components/ConfirmStatusModal.jsx';

export default function HospitalListPage() {
  const { apiUrl, token } = useAuth();
  const apiService = useMemo(() => createHospitalApiService(apiUrl, token), [apiUrl, token]);

  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [viewHospitalId, setViewHospitalId] = useState(null);
  const [editingHospital, setEditingHospital] = useState(null);
  const [assigningHospital, setAssigningHospital] = useState(null);
  const [statusHospital, setStatusHospital] = useState(null);

  const loadHospitals = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getHospitals({
        search,
        status: statusFilter,
        page,
        limit: 10,
      });
      setHospitals(res.data.hospitals || []);
      setPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Failed to retrieve hospitals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHospitals();
  }, [search, statusFilter, page]);

  const showNotification = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  const handleHospitalCreated = (newHosp) => {
    showNotification(`Hospital "${newHosp.name}" (${newHosp.code}) was created successfully.`);
    loadHospitals();
  };

  const handleHospitalUpdated = (updatedHosp) => {
    showNotification(`Hospital "${updatedHosp.name}" was updated successfully.`);
    loadHospitals();
  };

  const handleStatusChanged = (id, newStatus) => {
    showNotification(`Hospital status changed to ${newStatus}.`);
    loadHospitals();
  };

  const handleAdminAssigned = (data) => {
    showNotification(
      `Administrator ${data.user.first_name} ${data.user.last_name} provisioned for ${data.user.hospital_name}.`
    );
    loadHospitals();
  };

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* Toast Notification */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-4 py-3 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <span className="font-bold">✓</span>
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="bg-transparent border-0 text-emerald-800 hover:text-emerald-950 cursor-pointer text-base p-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Page Header Card */}
      <AppCard className="p-5 sm:p-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="m-0 text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Hospital Management
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm text-slate-500">
              Multi-tenant hospital registration, profile management, and Hospital Administrator provisioning
            </p>
          </div>

          <LightButton variant="primary" onClick={() => setIsCreateOpen(true)}>
            + Create New Hospital
          </LightButton>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3.5 flex-wrap">
          <div className="flex-1 min-w-[220px]">
            <input
              type="text"
              placeholder="Search by hospital name or code..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>

          {(search || statusFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearch('');
                setStatusFilter('ALL');
                setPage(1);
              }}
              className="bg-transparent border-0 text-primary hover:text-primary-700 text-xs font-medium cursor-pointer px-2 py-1"
            >
              Reset Filters
            </button>
          )}

          <div className="ml-auto text-xs text-slate-500">
            Total: <strong>{pagination.total}</strong> {pagination.total === 1 ? 'hospital' : 'hospitals'}
          </div>
        </div>
      </AppCard>

      {/* Main Table Card */}
      <AppCard className="p-0 overflow-hidden">
        {loading ? (
          <div className="text-center py-16 text-slate-500">
            <div className="text-base font-medium">Loading hospital records...</div>
            <div className="text-xs mt-1">Querying tenant registry from MySQL</div>
          </div>
        ) : error ? (
          <div className="p-10 text-center">
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 max-w-lg mx-auto mb-4 text-sm">
              {error}
            </div>
            <LightButton variant="secondary" onClick={loadHospitals}>
              Retry Connection
            </LightButton>
          </div>
        ) : hospitals.length === 0 ? (
          <div className="text-center py-16 px-6 text-slate-500">
            <div className="w-12 h-12 rounded-full bg-slate-100 inline-flex items-center justify-center text-xl mb-3 text-slate-400">
              🏥
            </div>
            <h3 className="m-0 mb-1.5 text-base font-semibold text-slate-900">
              No Hospitals Found
            </h3>
            <p className="m-0 mb-4 text-sm">
              {search || statusFilter !== 'ALL'
                ? 'No hospitals matched your search and filter criteria.'
                : 'No hospital tenants have been registered in the system yet.'}
            </p>
            <LightButton variant="primary" onClick={() => setIsCreateOpen(true)}>
              + Create First Hospital
            </LightButton>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-4 py-3">Hospital Name & Code</th>
                  <th className="px-4 py-3">Contact Information</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned Admin</th>
                  <th className="px-4 py-3">Created Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {hospitals.map((h, idx) => (
                  <tr
                    key={h.id}
                    className="hover:bg-slate-50/80 transition-colors even:bg-slate-50/40"
                  >
                    {/* Name & Code */}
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 text-sm">
                        {h.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold">
                          {h.code}
                        </span>
                        {h.registration_number && (
                          <span className="text-[11px] text-slate-500">
                            Reg: {h.registration_number}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Contact Info */}
                    <td className="px-4 py-3.5">
                      <div className="text-slate-800 font-medium">{h.contact_email}</div>
                      <div className="text-slate-500 text-xs mt-0.5">
                        {h.contact_phone}
                      </div>
                    </td>

                    {/* Location */}
                    <td className="px-4 py-3.5 text-slate-700">
                      <div>{h.city_name || 'N/A'}, {h.state_name || ''}</div>
                      <div className="text-[11px] text-slate-500">{h.country_name || ''}</div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        status={
                          h.status === 'ACTIVE'
                            ? 'active'
                            : h.status === 'INACTIVE'
                            ? 'neutral'
                            : 'danger'
                        }
                        label={h.status}
                      />
                    </td>

                    {/* Assigned Admin */}
                    <td className="px-4 py-3.5">
                      {h.admin_name ? (
                        <div>
                          <div className="font-medium text-slate-900">{h.admin_name}</div>
                          <div className="text-slate-500 text-[11px]">{h.admin_email}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs italic">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* Created Date */}
                    <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                      {formatDate(h.created_at)}
                    </td>

                    {/* Action Buttons */}
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {/* View Button */}
                        <button
                          type="button"
                          title="View Hospital Details"
                          onClick={() => setViewHospitalId(h.id)}
                          className="px-2.5 py-1 text-xs rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer font-medium transition-colors"
                        >
                          View
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          title="Edit Hospital Details"
                          onClick={() => setEditingHospital(h)}
                          className="px-2.5 py-1 text-xs rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer font-medium transition-colors"
                        >
                          Edit
                        </button>

                        {/* Manage / Assign Admin */}
                        <button
                          type="button"
                          title="Assign Administrator"
                          onClick={() => setAssigningHospital(h)}
                          className="px-2.5 py-1 text-xs rounded border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer font-medium transition-colors"
                        >
                          {h.admin_name ? 'Admins' : '+ Admin'}
                        </button>

                        {/* Status Toggle Button */}
                        <button
                          type="button"
                          title={h.status === 'ACTIVE' ? 'Deactivate Hospital' : 'Activate Hospital'}
                          onClick={() => setStatusHospital(h)}
                          className={
                            h.status === 'ACTIVE'
                              ? 'px-2.5 py-1 text-xs rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer font-medium transition-colors'
                              : 'px-2.5 py-1 text-xs rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer font-medium transition-colors'
                          }
                        >
                          {h.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between bg-slate-50 text-xs text-slate-500">
            <div>
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> (
              {pagination.total} total)
            </div>

            <div className="flex gap-2">
              <LightButton
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 text-xs"
              >
                Previous
              </LightButton>
              <LightButton
                variant="secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="px-3 py-1 text-xs"
              >
                Next
              </LightButton>
            </div>
          </div>
        )}
      </AppCard>

      {/* Modals */}
      <HospitalCreateModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleHospitalCreated}
        apiService={apiService}
      />

      <HospitalEditModal
        isOpen={Boolean(editingHospital)}
        onClose={() => setEditingHospital(null)}
        hospital={editingHospital}
        onUpdated={handleHospitalUpdated}
        apiService={apiService}
      />

      <HospitalViewModal
        isOpen={Boolean(viewHospitalId)}
        onClose={() => setViewHospitalId(null)}
        hospitalId={viewHospitalId}
        onEdit={(hosp) => {
          setViewHospitalId(null);
          setEditingHospital(hosp);
        }}
        onAssignAdmin={(hosp) => {
          setViewHospitalId(null);
          setAssigningHospital(hosp);
        }}
        apiService={apiService}
      />

      <AssignAdminModal
        isOpen={Boolean(assigningHospital)}
        onClose={() => setAssigningHospital(null)}
        hospital={assigningHospital}
        onAssigned={handleAdminAssigned}
        apiService={apiService}
      />

      <ConfirmStatusModal
        isOpen={Boolean(statusHospital)}
        onClose={() => setStatusHospital(null)}
        hospital={statusHospital}
        onStatusChanged={handleStatusChanged}
        apiService={apiService}
      />
    </div>
  );
}
