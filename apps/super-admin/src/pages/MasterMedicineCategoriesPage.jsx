import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createMedicineCategoryApiService } from '../api/medicineCategoryApi.js';
export default function MasterMedicineCategoriesPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const api = createMedicineCategoryApiService(apiUrl, token);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    isActive: true
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const loadCategories = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMasterCategories({
        search,
        status: selectedStatus,
        page,
        limit: 15
      });
      setCategories(res.data?.categories || res.data?.masterCategories || []);
      setPagination(res.data?.pagination || {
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
    loadCategories();
  }, [selectedStatus, page]);
  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    loadCategories();
  };
  const handleOpenAddModal = () => {
    setEditingCategory(null);
    setFormData({
      code: '',
      name: '',
      description: '',
      isActive: true
    });
    setFormError(null);
    setIsModalOpen(true);
  };
  const handleOpenEditModal = cat => {
    setEditingCategory(cat);
    setFormData({
      code: cat.code,
      name: cat.name,
      description: cat.description || '',
      isActive: Boolean(cat.is_active)
    });
    setFormError(null);
    setIsModalOpen(true);
  };
  const handleSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setFormError(null);
      if (editingCategory) {
        await api.updateCategory(editingCategory.id, {
          name: formData.name,
          description: formData.description,
          isActive: formData.isActive
        });
        setSuccessMsg(`Category "${formData.name}" updated successfully.`);
      } else {
        await api.createCategory(formData);
        setSuccessMsg(`Category "${formData.name}" created successfully.`);
      }
      setIsModalOpen(false);
      loadCategories();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleToggleStatus = async cat => {
    const nextStatus = !cat.is_active;
    const actionLabel = nextStatus ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${actionLabel} "${cat.name}"?`)) {
      return;
    }
    try {
      await api.toggleStatus(cat.id, nextStatus);
      setSuccessMsg(`Category "${cat.name}" ${nextStatus ? 'activated' : 'deactivated'} successfully.`);
      loadCategories();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err.message);
    }
  };
  return <div>
      {/* Page Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="mb-1.5 text-2xl font-bold text-slate-900">
            💊 Master Medicine Categories
          </h1>
          <p className="m-0 text-sm text-slate-500">
            Global pharmacological classifications available across all hospital pharmacies. Managed by Super Admin.
          </p>
        </div>
        <button onClick={handleOpenAddModal} className="bg-primary text-white border-0 rounded-lg py-2.5 px-[18px] text-sm font-semibold cursor-pointer inline-flex items-center gap-2 shadow-sm">
          <span>➕</span> Add Medicine Category
        </button>
      </div>

      {/* Alerts */}
      {successMsg && <div className="py-3 px-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg mb-5 text-sm">
          ✓ {successMsg}
        </div>}
      {error && <div className="py-3 px-4 bg-red-50 border border-red-200 text-red-800 rounded-lg mb-5 text-sm">
          ⚠️ {error}
        </div>}

      {/* Filters Bar */}
      <AppCard className="mb-6 py-4 px-5">
        <form onSubmit={handleSearchSubmit} className="flex gap-4 flex-wrap items-center">
          <div className="flex-1 min-w-60">
            <input type="text" placeholder="Search by code, category name, or description..." value={search} onChange={e => setSearch(e.target.value)} className="w-full py-2.5 px-3.5 border border-slate-300 rounded-md text-sm box-border" />
          </div>

          <div className="min-w-[150px]">
            <select value={selectedStatus} onChange={e => {
            setSelectedStatus(e.target.value);
            setPage(1);
          }} className="w-full py-2.5 px-3.5 border border-slate-300 rounded-md text-sm bg-white">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>

          <button type="submit" className="bg-slate-100 text-slate-700 border border-slate-300 rounded-md py-2.5 px-[18px] text-sm font-semibold cursor-pointer">
            Search
          </button>
        </form>
      </AppCard>

      {/* Table Card */}
      <AppCard className="p-0 overflow-hidden">
        {loading ? <div className="p-12 text-center text-slate-500 text-sm">
            Loading medicine categories...
          </div> : categories.length === 0 ? <div className="p-12 text-center text-slate-500 text-sm">
            No medicine categories found matching your query.
          </div> : <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3.5 px-[18px] font-semibold">Code</th>
                <th className="py-3.5 px-[18px] font-semibold">Category Name</th>
                <th className="py-3.5 px-[18px] font-semibold">Description</th>
                <th className="py-3.5 px-[18px] font-semibold">Status</th>
                <th className="py-3.5 px-[18px] font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat, idx) => <tr key={cat.id} className={(idx === categories.length - 1 ? "border-b-0" : "border-b border-slate-100") + " " + (idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                  <td className="py-3.5 px-[18px] font-semibold text-primary">
                    {cat.code}
                  </td>
                  <td className="py-3.5 px-[18px] font-semibold text-slate-900">
                    {cat.name}
                  </td>
                  <td className="py-3.5 px-[18px] text-slate-500 max-w-[360px]">
                    {cat.description || '—'}
                  </td>
                  <td className="py-3.5 px-[18px]">
                    <StatusBadge status={cat.is_active ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td className="py-3.5 px-[18px] text-right">
                    <div className="inline-flex gap-2 justify-end">
                      <LightButton onClick={() => handleOpenEditModal(cat)} className="py-1.5 px-3">
                        ✏️ Edit
                      </LightButton>
                      <button onClick={() => handleToggleStatus(cat)} className={"border rounded-md py-1.5 px-3 text-xs font-semibold cursor-pointer" + " " + (cat.is_active ? "bg-rose-50" : "bg-green-50") + " " + (cat.is_active ? "border-rose-200" : "border-green-200") + " " + (cat.is_active ? "text-rose-600" : "text-green-600")}>
                        {cat.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>)}
            </tbody>
          </table>}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && <div className="py-3.5 px-5 border-t border-slate-200 flex justify-between items-center bg-slate-50 text-xs text-slate-500">
            <div>
              Showing {categories.length} of {pagination.total} categories
            </div>
            <div className="flex gap-1.5">
              <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} className={"py-1.5 px-3 rounded-md border border-slate-300" + " " + (page <= 1 ? "bg-slate-100" : "bg-white") + " " + (page <= 1 ? "cursor-not-allowed" : "cursor-pointer") + " " + (page <= 1 ? "text-slate-400" : "text-slate-700")}>
                Previous
              </button>
              <span className="py-1.5 px-2.5 font-semibold">
                Page {page} of {pagination.totalPages}
              </span>
              <button disabled={page >= pagination.totalPages} onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} className={"py-1.5 px-3 rounded-md border border-slate-300" + " " + (page >= pagination.totalPages ? "bg-slate-100" : "bg-white") + " " + (page >= pagination.totalPages ? "cursor-not-allowed" : "cursor-pointer") + " " + (page >= pagination.totalPages ? "text-slate-400" : "text-slate-700")}>
                Next
              </button>
            </div>
          </div>}
      </AppCard>

      {/* Add / Edit Category Modal */}
      {isModalOpen && <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="m-0 text-lg font-bold text-slate-900">
                {editingCategory ? 'Edit Medicine Category' : 'Add New Medicine Category'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              {formError && <div className="py-2.5 px-3.5 bg-red-50 border border-red-200 text-red-800 rounded-md mb-4 text-xs">
                  ⚠️ {formError}
                </div>}

              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category Code <span className="text-red-500">*</span>
                </label>
                <input type="text" required disabled={Boolean(editingCategory)} placeholder="e.g. CARDIO, ANTIBIOTIC" value={formData.code} onChange={e => setFormData({
              ...formData,
              code: e.target.value.toUpperCase()
            })} className={"w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" + " " + (editingCategory ? "bg-slate-50" : "bg-white")} />
                {editingCategory && <span className="text-xs text-slate-400">Category code cannot be changed once created.</span>}
              </div>

              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category Name <span className="text-red-500">*</span>
                </label>
                <input type="text" required placeholder="e.g. Cardiovascular & Antihypertensives" value={formData.name} onChange={e => setFormData({
              ...formData,
              name: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Description
                </label>
                <textarea rows={3} placeholder="Clinical notes or therapeutic class description..." value={formData.description} onChange={e => setFormData({
              ...formData,
              description: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border font-sans" />
              </div>

              <div className="mb-6 flex items-center gap-2">
                <input type="checkbox" id="catActive" checked={formData.isActive} onChange={e => setFormData({
              ...formData,
              isActive: e.target.checked
            })} className="w-4 h-4 cursor-pointer" />
                <label htmlFor="catActive" className="text-sm text-slate-700 cursor-pointer">
                  Category is Active (Available for hospital pharmacies)
                </label>
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="py-[9px] px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={"py-[9px] px-5 rounded-md border-0 bg-primary text-white text-sm font-semibold" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
                  {submitting ? 'Saving...' : editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>}
    </div>;
}