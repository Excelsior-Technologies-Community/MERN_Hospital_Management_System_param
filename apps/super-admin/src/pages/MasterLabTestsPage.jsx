import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createLabMasterApiService } from '../api/labMasterApi.js';
export default function MasterLabTestsPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const api = createLabMasterApiService(apiUrl, token);
  const [tests, setTests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [formData, setFormData] = useState({
    testCode: '',
    testName: '',
    category: '',
    sampleType: '',
    normalRange: '',
    units: '',
    defaultTurnaroundHours: 24,
    isActive: true
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const loadTests = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMasterTests({
        search,
        category: selectedCategory,
        status: selectedStatus,
        page,
        limit: 15
      });
      setTests(res.data.masterTests || []);
      setCategories(res.data.categories || []);
      setPagination(res.data.pagination || {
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
    loadTests();
  }, [selectedCategory, selectedStatus, page]);
  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    loadTests();
  };
  const handleOpenAddModal = () => {
    setEditingTest(null);
    setFormData({
      testCode: '',
      testName: '',
      category: '',
      sampleType: '',
      normalRange: '',
      units: '',
      defaultTurnaroundHours: 24,
      isActive: true
    });
    setFormError(null);
    setIsModalOpen(true);
  };
  const handleOpenEditModal = test => {
    setEditingTest(test);
    setFormData({
      testCode: test.test_code,
      testName: test.test_name,
      category: test.category,
      sampleType: test.sample_type,
      normalRange: test.normal_range || '',
      units: test.units || '',
      defaultTurnaroundHours: test.default_turnaround_hours || 24,
      isActive: Boolean(test.is_active)
    });
    setFormError(null);
    setIsModalOpen(true);
  };
  const handleFormSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setFormError(null);
      if (editingTest) {
        await api.updateMasterTest(editingTest.id, formData);
        setSuccessMsg(`Master test "${formData.testName}" updated successfully.`);
      } else {
        await api.createMasterTest(formData);
        setSuccessMsg(`Master test "${formData.testName}" created successfully.`);
      }
      setIsModalOpen(false);
      loadTests();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleToggleStatus = async test => {
    try {
      const nextStatus = !test.is_active;
      await api.toggleStatus(test.id, nextStatus);
      setSuccessMsg(`Test "${test.test_name}" ${nextStatus ? 'activated' : 'deactivated'} successfully.`);
      loadTests();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err.message);
    }
  };
  return <div className="flex flex-col gap-6">
      <AppCard title="Master Laboratory Tests Catalog" subtitle="Global investigation master catalog for standardized diagnostic test definitions across all hospitals">
        {/* Alerts */}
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
            <input type="text" placeholder="Search by test name, code, or category..." value={search} onChange={e => setSearch(e.target.value)} className="flex-1 min-w-55 py-2 px-3 border border-slate-300 rounded-md text-xs" />
            <LightButton variant="secondary" size="small" type="submit">
              🔍 Search
            </LightButton>
            {search && <LightButton variant="secondary" size="small" type="button" onClick={() => {
            setSearch('');
            setPage(1);
            api.getMasterTests({
              category: selectedCategory,
              status: selectedStatus,
              page: 1,
              limit: 15
            }).then(r => {
              setTests(r.data.masterTests || []);
              setPagination(r.data.pagination || {
                total: 0,
                totalPages: 1
              });
            });
          }}>
                Clear
              </LightButton>}
          </form>

          {/* Action Button */}
          <LightButton variant="primary" onClick={handleOpenAddModal}>
            ➕ Add Master Test
          </LightButton>
        </div>

        {/* Filters */}
        <div className="flex gap-3 items-center flex-wrap mb-4 py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Category:</span>
            <select value={selectedCategory} onChange={e => {
            setSelectedCategory(e.target.value);
            setPage(1);
          }} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs">
              <option value="ALL">All Categories</option>
              {categories.map(c => <option key={c} value={c}>
                  {c}
                </option>)}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Status:</span>
            <select value={selectedStatus} onChange={e => {
            setSelectedStatus(e.target.value);
            setPage(1);
          }} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>

          <div className="ml-auto text-xs text-slate-500">
            Showing <strong>{tests.length}</strong> of <strong>{pagination.total}</strong> master tests
          </div>
        </div>

        {/* Tests Table */}
        {loading ? <div className="p-12 text-center text-slate-500">Loading master laboratory catalog...</div> : tests.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-2">🔬</div>
            <div className="text-base font-semibold text-slate-900 mb-1">
              No master laboratory tests found
            </div>
            <div className="text-xs text-slate-500 mb-4">
              Create standardized laboratory test definitions that hospitals can assign to their catalog.
            </div>
            <LightButton variant="primary" onClick={handleOpenAddModal}>
              Create First Master Test
            </LightButton>
          </div> : <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Test Name</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Sample Type</th>
                  <th className="py-3 px-4 font-semibold">Normal Range / Units</th>
                  <th className="py-3 px-4 font-semibold">Turnaround</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tests.map(t => <tr key={t.id} className="border-b border-slate-100 transition-all">
                    <td className="py-3 px-4 font-bold text-primary font-mono">
                      {t.test_code}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {t.test_name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="bg-slate-100 py-[3px] px-2 rounded-xl text-xs text-slate-600 font-medium">
                        {t.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{t.sample_type}</td>
                    <td className="py-3 px-4 text-slate-500 max-w-[200px]">
                      {t.normal_range || '---'} {t.units ? `(${t.units})` : ''}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {t.default_turnaround_hours} hrs
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={t.is_active ? 'success' : 'danger'} label={t.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1.5">
                        <LightButton variant="secondary" size="small" onClick={() => handleOpenEditModal(t)}>
                          ✏️ Edit
                        </LightButton>
                        <LightButton variant={t.is_active ? 'danger' : 'secondary'} size="small" onClick={() => handleToggleStatus(t)}>
                          {t.is_active ? 'Deactivate' : 'Activate'}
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

      {/* Add / Edit Master Test Modal */}
      {isModalOpen && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex justify-between items-center mb-5">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                {editingTest ? '✏️ Edit Master Laboratory Test' : '➕ Add Global Master Laboratory Test'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
                ✕
              </button>
            </div>

            {formError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-2.5 px-3.5 text-xs mb-4">
                ⚠️ {formError}
              </div>}

            <form onSubmit={handleFormSubmit}>
              <div className="flex flex-col gap-3.5">
                <div className="grid grid-cols-[1fr_2fr] gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Test Code <span className="text-red-500">*</span>
                    </label>
                    <input type="text" required disabled={!!editingTest} placeholder="e.g. CBC, FBS" value={formData.testCode} onChange={e => setFormData(p => ({
                  ...p,
                  testCode: e.target.value
                }))} className={"w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border uppercase" + " " + (editingTest ? "bg-slate-100" : "bg-white")} />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Test Name <span className="text-red-500">*</span>
                    </label>
                    <input type="text" required placeholder="e.g. Complete Blood Count" value={formData.testName} onChange={e => setFormData(p => ({
                  ...p,
                  testName: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category <span className="text-red-500">*</span>
                    </label>
                    <input type="text" required placeholder="e.g. Hematology, Biochemistry" value={formData.category} onChange={e => setFormData(p => ({
                  ...p,
                  category: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sample Type <span className="text-red-500">*</span>
                    </label>
                    <input type="text" required placeholder="e.g. Whole Blood, Serum, Urine" value={formData.sampleType} onChange={e => setFormData(p => ({
                  ...p,
                  sampleType: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>
                </div>

                <div className="grid grid-cols-[2fr_1fr] gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Normal Biological Range
                    </label>
                    <input type="text" placeholder="e.g. 70 - 99 mg/dL" value={formData.normalRange} onChange={e => setFormData(p => ({
                  ...p,
                  normalRange: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Units
                    </label>
                    <input type="text" placeholder="e.g. mg/dL, %" value={formData.units} onChange={e => setFormData(p => ({
                  ...p,
                  units: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Turnaround Time (Hours)
                    </label>
                    <input type="number" min="1" required value={formData.defaultTurnaroundHours} onChange={e => setFormData(p => ({
                  ...p,
                  defaultTurnaroundHours: e.target.value
                }))} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                  </div>

                  <div className="flex items-center mt-5">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={formData.isActive} onChange={e => setFormData(p => ({
                    ...p,
                    isActive: e.target.checked
                  }))} />
                      Active for Hospital Assignment
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 mt-4">
                  <LightButton variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={submitting}>
                    Cancel
                  </LightButton>
                  <LightButton variant="primary" type="submit" disabled={submitting}>
                    {submitting ? 'Saving...' : editingTest ? 'Save Changes' : 'Create Master Test'}
                  </LightButton>
                </div>
              </div>
            </form>
          </div>
        </div>}
    </div>;
}