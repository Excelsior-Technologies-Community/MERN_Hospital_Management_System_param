import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createHospitalLabApiService } from '../api/hospitalLabApi.js';
export default function HospitalLabTestsPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const api = createHospitalLabApiService(apiUrl, token);
  const [tests, setTests] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [availableMasterTests, setAvailableMasterTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Assign Modal
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    masterTestId: '',
    hospitalDepartmentId: '',
    testPrice: '500.00',
    isAvailable: true
  });
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState(null);

  // Edit Price Modal
  const [editingTest, setEditingTest] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState(null);
  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [testsRes, deptsRes] = await Promise.all([api.getHospitalTests({
        search,
        departmentId: selectedDept,
        availableOnly,
        page,
        limit: 20
      }), api.getHospitalDepartments()]);
      setTests(testsRes.data.tests || []);
      setPagination(testsRes.data.pagination || {
        total: 0,
        totalPages: 1
      });
      setDepartments(deptsRes.data.departments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadData();
  }, [selectedDept, availableOnly, page]);
  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    loadData();
  };
  const handleOpenAssignModal = async () => {
    try {
      setAssignError(null);
      const masterRes = await api.getAvailableMasterTests();
      const allMaster = masterRes.data || [];
      // Filter only unassigned active master tests
      const unassigned = allMaster.filter(m => !m.is_assigned);
      setAvailableMasterTests(unassigned);
      const defaultDept = departments[0]?.id || '';
      const defaultMaster = unassigned[0]?.id || '';
      setAssignForm({
        masterTestId: defaultMaster,
        hospitalDepartmentId: defaultDept,
        testPrice: '500.00',
        isAvailable: true
      });
      setIsAssignModalOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };
  const handleAssignSubmit = async e => {
    e.preventDefault();
    try {
      setAssigning(true);
      setAssignError(null);
      const priceNum = parseFloat(assignForm.testPrice);
      if (isNaN(priceNum) || priceNum <= 0) {
        throw new Error('Test price must be a valid number greater than 0');
      }
      await api.assignTest(assignForm);
      setSuccessMsg('Laboratory test successfully assigned to your hospital.');
      setIsAssignModalOpen(false);
      loadData();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  };
  const handleOpenEditModal = test => {
    setEditingTest(test);
    setEditPrice(test.test_price);
    setEditDeptId(test.hospital_department_id);
    setEditError(null);
  };
  const handleEditSubmit = async e => {
    e.preventDefault();
    try {
      setSavingEdit(true);
      setEditError(null);
      const priceNum = parseFloat(editPrice);
      if (isNaN(priceNum) || priceNum <= 0) {
        throw new Error('Test price must be a valid number greater than 0');
      }
      await api.updateTest(editingTest.id, {
        testPrice: priceNum,
        hospitalDepartmentId: editDeptId
      });
      setSuccessMsg(`Test "${editingTest.test_name}" configuration updated.`);
      setEditingTest(null);
      loadData();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };
  const handleToggleStatus = async test => {
    try {
      const nextStatus = !test.is_available;
      await api.toggleStatus(test.id, nextStatus);
      setSuccessMsg(`Test "${test.test_name}" marked as ${nextStatus ? 'available' : 'unavailable'}.`);
      loadData();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err.message);
    }
  };
  return <div className="flex flex-col gap-6">
      <AppCard title="Hospital Laboratory & Investigation Catalog" subtitle="Manage laboratory test availability, department mappings, and pricing for this hospital facility">
        {successMsg && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm mb-4">
            ✅ {successMsg}
          </div>}

        {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm mb-4">
            ⚠️ {error}
          </div>}

        {/* Top Control Bar */}
        <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-wrap flex-1 max-w-xl">
            <input type="text" placeholder="Search assigned tests by code, name, or category..." value={search} onChange={e => setSearch(e.target.value)} className="flex-1 min-w-55 py-2 px-3 border border-slate-300 rounded-md text-xs" />
            <LightButton variant="secondary" size="small" type="submit">
              🔍 Search
            </LightButton>
            {search && <LightButton variant="secondary" size="small" type="button" onClick={() => {
            setSearch('');
            setPage(1);
            api.getHospitalTests({
              departmentId: selectedDept,
              availableOnly,
              page: 1,
              limit: 20
            }).then(r => {
              setTests(r.data.tests || []);
              setPagination(r.data.pagination || {
                total: 0,
                totalPages: 1
              });
            });
          }}>
                Clear
              </LightButton>}
          </form>

          <LightButton variant="primary" onClick={handleOpenAssignModal}>
            ➕ Assign New Test to Hospital
          </LightButton>
        </div>

        {/* Filters */}
        <div className="flex gap-3 items-center flex-wrap mb-4 py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Department:</span>
            <select value={selectedDept} onChange={e => {
            setSelectedDept(e.target.value);
            setPage(1);
          }} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs">
              <option value="ALL">All Departments</option>
              {departments.map(d => <option key={d.id} value={d.id}>
                  {d.custom_name || d.name}
                </option>)}
            </select>
          </div>

          <div className="flex items-center">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={availableOnly} onChange={e => {
              setAvailableOnly(e.target.checked);
              setPage(1);
            }} />
              Available for Doctor Ordering Only
            </label>
          </div>

          <div className="ml-auto text-xs text-slate-500">
            Showing <strong>{tests.length}</strong> of <strong>{pagination.total}</strong> assigned tests
          </div>
        </div>

        {/* Tests Table */}
        {loading ? <div className="p-12 text-center text-slate-500">Loading assigned hospital laboratory tests...</div> : tests.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-2">🔬</div>
            <div className="text-base font-semibold text-slate-900 mb-1">
              No laboratory tests assigned yet
            </div>
            <div className="text-xs text-slate-500 mb-4">
              Assign tests from the central master catalog and configure hospital-specific pricing so doctors can order investigations.
            </div>
            <LightButton variant="primary" onClick={handleOpenAssignModal}>
              Assign Your First Test
            </LightButton>
          </div> : <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Test Name</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Department</th>
                  <th className="py-3 px-4 font-semibold">Sample Type</th>
                  <th className="py-3 px-4 font-semibold">Hospital Price</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tests.map(t => <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-3 px-4 font-bold text-primary font-mono">
                      {t.test_code}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {t.test_name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="bg-slate-100 py-[3px] px-2 rounded-xl text-xs text-slate-600">
                        {t.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{t.department_name}</td>
                    <td className="py-3 px-4 text-slate-500">{t.sample_type}</td>
                    <td className="py-3 px-4 font-bold text-emerald-600 text-sm">
                      ₹{parseFloat(t.test_price).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={t.is_available && t.master_is_active ? 'success' : 'danger'} label={t.is_available && t.master_is_active ? 'AVAILABLE' : 'DISABLED'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1.5">
                        <LightButton variant="secondary" size="small" onClick={() => handleOpenEditModal(t)}>
                          ✏️ Edit Price
                        </LightButton>
                        <LightButton variant={t.is_available ? 'danger' : 'secondary'} size="small" onClick={() => handleToggleStatus(t)}>
                          {t.is_available ? 'Disable' : 'Enable'}
                        </LightButton>
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>}

        {/* Pagination */}
        {pagination.totalPages > 1 && <div className="flex justify-center gap-2 mt-5">
            <LightButton variant="secondary" size="small" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              Previous
            </LightButton>
            <span className="text-xs self-center text-slate-500">
              Page {page} of {pagination.totalPages}
            </span>
            <LightButton variant="secondary" size="small" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>
              Next
            </LightButton>
          </div>}
      </AppCard>

      {/* Assign Test Modal */}
      {isAssignModalOpen && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl p-6">
            <div className="flex justify-between items-center mb-[18px]">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                ➕ Assign Master Test to Hospital
              </h3>
              <button type="button" onClick={() => setIsAssignModalOpen(false)} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
                ✕
              </button>
            </div>

            {assignError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-2.5 px-3.5 text-xs mb-4">
                ⚠️ {assignError}
              </div>}

            {availableMasterTests.length === 0 ? <div className="text-center p-6 text-slate-500">
                <p>All active master laboratory tests are already assigned to this hospital.</p>
                <LightButton variant="secondary" onClick={() => setIsAssignModalOpen(false)}>
                  Close
                </LightButton>
              </div> : <form onSubmit={handleAssignSubmit}>
                <div className="flex flex-col gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Master Laboratory Test <span className="text-red-500">*</span>
                    </label>
                    <select required value={assignForm.masterTestId} onChange={e => setAssignForm(p => ({
                ...p,
                masterTestId: e.target.value
              }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs">
                      {availableMasterTests.map(m => <option key={m.id} value={m.id}>
                          {m.test_name} ({m.test_code}) • {m.category}
                        </option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Associated Department <span className="text-red-500">*</span>
                    </label>
                    <select required value={assignForm.hospitalDepartmentId} onChange={e => setAssignForm(p => ({
                ...p,
                hospitalDepartmentId: e.target.value
              }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs">
                      {departments.map(d => <option key={d.id} value={d.id}>
                          {d.custom_name || d.name}
                        </option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Hospital Test Price (₹) <span className="text-red-500">*</span>
                    </label>
                    <input type="number" step="0.01" min="1" required placeholder="e.g. 500.00" value={assignForm.testPrice} onChange={e => setAssignForm(p => ({
                ...p,
                testPrice: e.target.value
              }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    <div className="text-[11px] text-slate-500 mt-[3px]">
                      Must be a positive value. This rate will be charged when doctors order this investigation.
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={assignForm.isAvailable} onChange={e => setAssignForm(p => ({
                  ...p,
                  isAvailable: e.target.checked
                }))} />
                      Make immediately available for doctors in OPD consultation
                    </label>
                  </div>

                  <div className="flex justify-end gap-2.5 mt-4">
                    <LightButton variant="secondary" type="button" onClick={() => setIsAssignModalOpen(false)} disabled={assigning}>
                      Cancel
                    </LightButton>
                    <LightButton variant="primary" type="submit" disabled={assigning}>
                      {assigning ? 'Assigning...' : 'Assign Test'}
                    </LightButton>
                  </div>
                </div>
              </form>}
          </div>
        </div>}

      {/* Edit Test Price Modal */}
      {editingTest && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl p-6">
            <div className="flex justify-between items-center mb-[18px]">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                ✏️ Edit Test Configuration
              </h3>
              <button type="button" onClick={() => setEditingTest(null)} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 mb-4">
              <div className="text-sm font-bold text-slate-900">{editingTest.test_name}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Code: <strong>{editingTest.test_code}</strong> • Category: {editingTest.category}
              </div>
            </div>

            {editError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-2.5 px-3.5 text-xs mb-4">
                ⚠️ {editError}
              </div>}

            <form onSubmit={handleEditSubmit}>
              <div className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hospital Department
                  </label>
                  <select value={editDeptId} onChange={e => setEditDeptId(e.target.value)} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs">
                    {departments.map(d => <option key={d.id} value={d.id}>
                        {d.custom_name || d.name}
                      </option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Configured Test Price (₹) <span className="text-red-500">*</span>
                  </label>
                  <input type="number" step="0.01" min="1" required value={editPrice} onChange={e => setEditPrice(e.target.value)} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                </div>

                <div className="flex justify-end gap-2.5 mt-4">
                  <LightButton variant="secondary" type="button" onClick={() => setEditingTest(null)} disabled={savingEdit}>
                    Cancel
                  </LightButton>
                  <LightButton variant="primary" type="submit" disabled={savingEdit}>
                    {savingEdit ? 'Saving...' : 'Update Price'}
                  </LightButton>
                </div>
              </div>
            </form>
          </div>
        </div>}
    </div>;
}