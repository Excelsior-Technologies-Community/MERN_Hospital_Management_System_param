import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export function EditDepartmentModal({
  isOpen,
  onClose,
  department,
  onUpdated,
  apiService
}) {
  const [customName, setCustomName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  useEffect(() => {
    if (isOpen && department) {
      setApiError(null);
      setCustomName(department.custom_name || '');
      setDescription(department.description || '');
    }
  }, [isOpen, department]);
  const handleSubmit = async e => {
    e.preventDefault();
    setApiError(null);
    try {
      setSubmitting(true);
      const res = await apiService.updateDepartment(department.id, {
        customName: customName.trim() || undefined,
        description: description.trim() || undefined
      });
      onUpdated(res.data);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to update department settings');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !department) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Edit Department Settings
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Base Global Department: <strong>{department.global_name}</strong> ({department.global_code})
            </p>
          </div>
          <button onClick={onClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 leading-none py-1 px-2">
            ×
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-6">
            {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-[18px]">
                <strong>Error:</strong> {apiError}
              </div>}

            <div className="flex flex-col gap-4">
              {/* Global Department (Immutable) */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Global Department Master (Immutable)
                </label>
                <input type="text" value={`${department.global_name} (${department.global_code})`} disabled className="w-full py-2 px-3 rounded-md border border-slate-200 text-sm bg-slate-100 text-slate-500 box-border cursor-not-allowed font-semibold" />
                <span className="text-[11px] text-slate-500 block mt-1">
                  Global department master records can only be altered by Super Administrators.
                </span>
              </div>

              {/* Custom Hospital Department Name */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Custom Hospital Department Name
                </label>
                <input type="text" value={customName} onChange={e => setCustomName(e.target.value)} placeholder="e.g. Advanced Cardiac Sciences Institute" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                <span className="text-[11px] text-slate-500 block mt-1">
                  Leave blank to use the standard global name "{department.global_name}".
                </span>
              </div>

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hospital Notes & Location Description
                </label>
                <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Inpatient Block 2, Level 3" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border font-sans resize-y" />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
            <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </LightButton>
            <LightButton variant="primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Changes'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}