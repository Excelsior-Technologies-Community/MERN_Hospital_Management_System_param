import React, { useState, useEffect, useMemo } from 'react';
import { AppCard, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createPatientApiService } from '../api/patientApi.js';
import { RegisterPatientModal } from '../components/RegisterPatientModal.jsx';
import { EditPatientModal } from '../components/EditPatientModal.jsx';
import { ViewPatientModal } from '../components/ViewPatientModal.jsx';
export default function PatientListPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const apiService = useMemo(() => createPatientApiService(apiUrl, token), [apiUrl, token]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  });

  // Modals state
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [viewPatientId, setViewPatientId] = useState(null);
  const [editingPatient, setEditingPatient] = useState(null);
  const loadPatients = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getPatients({
        search,
        gender: genderFilter,
        bloodGroup: bloodGroupFilter,
        page,
        limit: 10
      });
      setPatients(res.data.patients || []);
      setPagination(res.data.pagination || {
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message || 'Failed to retrieve patients');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadPatients();
  }, [search, genderFilter, bloodGroupFilter, page]);
  const showNotification = msg => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };
  const handlePatientCreated = newPatient => {
    showNotification(`Patient ${newPatient.full_name} registered successfully (UHID: ${newPatient.uhid}).`);
    loadPatients();
  };
  const handlePatientUpdated = updatedPatient => {
    showNotification(`Patient ${updatedPatient.full_name} profile updated.`);
    loadPatients();
  };
  const calculateAge = dobString => {
    if (!dobString) return '---';
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDate = new Date(diffMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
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
        {/* Header */}
        <div className="flex justify-between items-center mb-5 flex-wrap gap-3">
          <div>
            <h2 className="m-0 text-xl font-bold text-slate-900">
              Patient Management & Registry
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Hospital-scoped patient health records, UHID allocation, demographics, and clinical history.
            </p>
          </div>
          <LightButton variant="primary" onClick={() => setIsRegisterOpen(true)}>
            + Register Patient
          </LightButton>
        </div>

        {/* Filter Bar */}
        <div className="flex gap-3 mb-5 flex-wrap items-center">
          {/* Search Input */}
          <div className="flex-1 min-w-65">
            <input type="text" placeholder="Search by name, UHID, phone, or email..." value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm outline-none box-border" />
          </div>

          {/* Gender Filter */}
          <div className="min-w-[150px]">
            <select value={genderFilter} onChange={e => {
            setGenderFilter(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none">
              <option value="ALL">All Genders</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {/* Blood Group Filter */}
          <div className="min-w-40">
            <select value={bloodGroupFilter} onChange={e => {
            setBloodGroupFilter(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none">
              <option value="ALL">All Blood Groups</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
          </div>
        </div>

        {/* Error Alert */}
        {error && <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 mb-5 flex items-center justify-between">
            <span>⚠️ {error}</span>
            <LightButton variant="secondary" onClick={loadPatients}>
              Retry
            </LightButton>
          </div>}

        {/* Table Content */}
        {loading ? <div className="p-15 text-center text-slate-500">
            Loading patient records...
          </div> : patients.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-3">🩺</div>
            <h4 className="mb-1.5 text-base font-semibold text-slate-900">
              No Patients Found
            </h4>
            <p className="mb-4 text-xs text-slate-500">
              {search || genderFilter !== 'ALL' || bloodGroupFilter !== 'ALL' ? 'No registered patients match your search criteria. Try clearing search filters.' : 'No patients have been registered at this hospital yet.'}
            </p>
            {search || genderFilter !== 'ALL' || bloodGroupFilter !== 'ALL' ? <LightButton variant="secondary" onClick={() => {
          setSearch('');
          setGenderFilter('ALL');
          setBloodGroupFilter('ALL');
        }}>
                Reset Filters
              </LightButton> : <LightButton variant="primary" onClick={() => setIsRegisterOpen(true)}>
                + Register First Patient
              </LightButton>}
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-slate-200 text-slate-600 text-xs uppercase">
                  <th className="py-3 px-3.5">Patient Name</th>
                  <th className="py-3 px-3.5">UHID</th>
                  <th className="py-3 px-3.5">Age / Gender</th>
                  <th className="py-3 px-3.5">Blood Group</th>
                  <th className="py-3 px-3.5">Contact Phone</th>
                  <th className="py-3 px-3.5">Clinical Flags</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map(pat => <tr key={pat.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                    {/* Full Name & Email */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{pat.full_name}</div>
                      {pat.email && <div className="text-xs text-slate-500">{pat.email}</div>}
                    </td>

                    {/* UHID */}
                    <td className="py-3 px-3.5">
                      <span className="font-mono text-xs font-semibold bg-slate-100 py-[3px] px-1.5 rounded text-primary">
                        {pat.uhid}
                      </span>
                    </td>

                    {/* Age / Gender */}
                    <td className="py-3 px-3.5 text-slate-700">
                      {calculateAge(pat.date_of_birth)} yrs • {pat.gender}
                    </td>

                    {/* Blood Group */}
                    <td className="py-3 px-3.5">
                      <span className={"font-bold text-xs py-0.5 px-2 rounded-xl" + " " + (pat.blood_group === 'UNKNOWN' ? "bg-slate-100" : "bg-red-100") + " " + (pat.blood_group === 'UNKNOWN' ? "text-slate-500" : "text-red-700")}>
                        {pat.blood_group}
                      </span>
                    </td>

                    {/* Phone */}
                    <td className="py-3 px-3.5 text-slate-700">
                      {pat.phone}
                    </td>

                    {/* Clinical Flags */}
                    <td className="py-3 px-3.5">
                      {pat.allergies_count > 0 ? <span className="text-xs font-semibold py-0.5 px-2 rounded-xl bg-amber-100 text-amber-700">
                          ⚠️ {pat.allergies_count} Allergies
                        </span> : <span className="text-xs text-slate-400">None recorded</span>}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <LightButton variant="secondary" size="small" onClick={() => setViewPatientId(pat.id)}>
                          Health Record
                        </LightButton>
                        <LightButton variant="secondary" size="small" onClick={() => setEditingPatient(pat)}>
                          Edit Profile
                        </LightButton>
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && <div className="flex justify-between items-center pt-4 mt-4 border-t border-slate-200 text-xs text-slate-500">
                <div>
                  Showing {patients.length} of {pagination.total} patients (Page {pagination.page} of{' '}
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

      {/* Register Patient Modal */}
      <RegisterPatientModal isOpen={isRegisterOpen} onClose={() => setIsRegisterOpen(false)} onCreated={handlePatientCreated} apiService={apiService} />

      {/* View Patient Modal */}
      <ViewPatientModal isOpen={Boolean(viewPatientId)} onClose={() => setViewPatientId(null)} patientId={viewPatientId} apiService={apiService} onEditClick={pat => setEditingPatient(pat)} />

      {/* Edit Patient Modal */}
      <EditPatientModal isOpen={Boolean(editingPatient)} onClose={() => setEditingPatient(null)} patient={editingPatient} onUpdated={handlePatientUpdated} apiService={apiService} />
    </div>;
}