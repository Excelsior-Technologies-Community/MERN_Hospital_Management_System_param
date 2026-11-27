import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { createAdmissionApiService } from '../api/admissionApi.js';
import ViewAdmissionDetailsModal from '../components/ViewAdmissionDetailsModal.jsx';
import CreateAdmissionModal from '../components/CreateAdmissionModal.jsx';
import DischargePatientModal from '../components/DischargePatientModal.jsx';
export default function HospitalAdmissionsPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const admissionApi = createAdmissionApiService(apiUrl, token);
  const [admissions, setAdmissions] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [selectedAdmissionId, setSelectedAdmissionId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const fetchAdmissions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await admissionApi.getAdmissions({
        search,
        status: statusFilter,
        dateFrom,
        dateTo,
        page: pagination.page,
        limit: pagination.limit
      });
      if (res.success) {
        setAdmissions(res.data.admissions || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch admissions list');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, dateFrom, dateTo, pagination.page, pagination.limit]);
  useEffect(() => {
    fetchAdmissions();
  }, [fetchAdmissions]);

  // Derived metrics from current view
  const activeCount = admissions.filter(a => a.status === 'ADMITTED').length;
  const dischargedCount = admissions.filter(a => a.status === 'DISCHARGED').length;
  return <div className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 m-0">
            🏥 IPD Admission Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage inpatient admissions, bed assignments, and patient discharge workflows
          </p>
        </div>

        <button onClick={() => setShowCreateModal(true)} className="inline-flex items-center gap-2 bg-primary text-white border-0 rounded-lg py-2.5 px-[18px] text-sm font-semibold cursor-pointer shadow-sm">
          ➕ New Inpatient Admission
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
          <span className="text-[11px] text-slate-500 font-bold uppercase">
            Currently Admitted
          </span>
          <div className="text-3xl font-extrabold text-primary mt-1">
            {activeCount}
          </div>
          <span className="text-xs text-primary">Active inpatients occupying beds</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
          <span className="text-[11px] text-slate-500 font-bold uppercase">
            Discharged (Loaded)
          </span>
          <div className="text-3xl font-extrabold text-green-600 mt-1">
            {dischargedCount}
          </div>
          <span className="text-xs text-green-600">Completed inpatient stays</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl py-4 px-5">
          <span className="text-[11px] text-slate-500 font-bold uppercase">
            Total Recorded Admissions
          </span>
          <div className="text-3xl font-extrabold text-purple-600 mt-1">
            {pagination.total || admissions.length}
          </div>
          <span className="text-xs text-purple-600">Cumulative hospital admissions</span>
        </div>
      </div>

      {/* Action Alerts */}
      {actionSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm">
          ✅ {actionSuccess}
        </div>}
      {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
          ⚠️ {error}
        </div>}

      {/* Filters and Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl py-4 px-5 flex flex-col gap-3">
        <div className="flex gap-3 flex-wrap items-center justify-between">
          {/* Status Pills */}
          <div className="flex gap-2 flex-wrap">
            {['ALL', 'ADMITTED', 'DISCHARGED'].map(st => <button key={st} onClick={() => setStatusFilter(st)} className={"py-1.5 px-3.5 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (statusFilter === st ? "border-primary" : "border-slate-300") + " " + (statusFilter === st ? "bg-sky-100" : "bg-white") + " " + (statusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (statusFilter === st ? "font-bold" : "font-medium")}>
                {st === 'ALL' ? 'All Records' : st === 'ADMITTED' ? '🏥 Active Admitted' : '🏁 Discharged'}
              </button>)}
          </div>

          {/* Date Range & Search */}
          <div className="flex gap-2 flex-wrap items-center">
            <input type="date" title="From date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs" />
            <span className="text-slate-500 text-xs">to</span>
            <input type="date" title="To date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs" />

            <input type="text" placeholder="Search patient / UHID / Admission #..." value={search} onChange={e => setSearch(e.target.value)} className="py-1.5 px-3 rounded-md border border-slate-300 text-xs min-w-55" />

            {(search || dateFrom || dateTo || statusFilter !== 'ALL') && <button onClick={() => {
            setSearch('');
            setDateFrom('');
            setDateTo('');
            setStatusFilter('ALL');
          }} className="py-1.5 px-3 rounded-md border border-slate-300 bg-white text-slate-500 text-xs cursor-pointer">
                Reset
              </button>}
          </div>
        </div>
      </div>

      {/* Admissions Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? <div className="p-10 text-center text-slate-500">
            Loading inpatient admission records...
          </div> : admissions.length === 0 ? <div className="py-12 px-6 text-center text-slate-500">
            <div className="text-3xl mb-2">🏥</div>
            <div className="text-base font-semibold text-slate-900 mb-1">
              No admissions found
            </div>
            <div className="text-xs">
              No inpatient records matching the current filters.
            </div>
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                  <th className="py-3 px-3.5">Admission #</th>
                  <th className="py-3 px-3.5">Patient Details</th>
                  <th className="py-3 px-3.5">Doctor & Dept</th>
                  <th className="py-3 px-3.5">Ward & Bed</th>
                  <th className="py-3 px-3.5">Admission Date</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {admissions.map(adm => <tr key={adm.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                    {/* Admission # */}
                    <td className="py-3 px-3.5">
                      <span className="font-mono text-xs font-bold bg-blue-50 text-blue-700 py-[3px] px-2 rounded-md border border-blue-200">
                        {adm.admission_number}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {adm.admission_type}
                      </div>
                    </td>

                    {/* Patient */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{adm.patient_name}</div>
                      <div className="text-xs text-primary font-mono">
                        {adm.patient_uhid}
                      </div>
                    </td>

                    {/* Doctor */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-700">{adm.doctor_name}</div>
                      <div className="text-xs text-slate-500">
                        {adm.department_name || adm.doctor_specialization || 'Inpatient Services'}
                      </div>
                    </td>

                    {/* Ward & Bed */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">
                        {adm.ward_name || <span className="text-slate-400">Unassigned</span>}
                      </div>
                      <div className="text-xs text-emerald-600 font-medium">
                        {adm.bed_number ? `Bed #${adm.bed_number}` : 'No bed allocated'}
                      </div>
                    </td>

                    {/* Admission Date */}
                    <td className="py-3 px-3.5 text-slate-700">
                      <div>{new Date(adm.admission_date).toLocaleDateString()}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(adm.admission_date).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3.5">
                      <span className={"inline-block py-[3px] px-2.5 rounded-full text-xs font-bold" + " " + (adm.status === 'ADMITTED' ? "bg-emerald-50" : "bg-slate-100") + " " + (adm.status === 'ADMITTED' ? "text-emerald-700" : "text-slate-600") + " " + (adm.status === 'ADMITTED' ? "border border-emerald-200" : "border border-slate-300")}>
                        {adm.status === 'ADMITTED' ? '🏥 ADMITTED' : `🏁 ${adm.status}`}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex gap-2 items-center">
                        <button title="View Inpatient Admission Details" onClick={() => setSelectedAdmissionId(adm.id)} className="py-[5px] px-2.5 rounded-md border border-slate-300 bg-white text-primary text-xs font-semibold cursor-pointer">
                          👁️ Details
                        </button>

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

      {/* Modals */}
      <ViewAdmissionDetailsModal isOpen={!!selectedAdmissionId} onClose={() => setSelectedAdmissionId(null)} admissionId={selectedAdmissionId} admissionApi={admissionApi} onDischargeClick={adm => setDischargeTarget(adm)} />

      <CreateAdmissionModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} admissionApi={admissionApi} onSuccess={newAdmission => {
      setActionSuccess(`Patient successfully admitted to IPD (Admission #${newAdmission.admission_number}).`);
      fetchAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />

      <DischargePatientModal isOpen={!!dischargeTarget} onClose={() => setDischargeTarget(null)} admission={dischargeTarget} admissionApi={admissionApi} onSuccess={discharged => {
      setActionSuccess(`Patient discharged successfully. Bed freed for admission #${discharged.admission_number}.`);
      fetchAdmissions();
      setTimeout(() => setActionSuccess(null), 6000);
    }} />
    </div>;
}