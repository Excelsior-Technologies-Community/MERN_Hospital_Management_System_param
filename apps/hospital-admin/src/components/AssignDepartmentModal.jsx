import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export function AssignDepartmentModal({
  isOpen,
  onClose,
  onAssigned,
  apiService
}) {
  const [availableDepartments, setAvailableDepartments] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [formData, setFormData] = useState({
    globalDepartmentId: '',
    customName: '',
    description: '',
    isActive: true
  });
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  useEffect(() => {
    if (isOpen) {
      setApiError(null);
      setFormErrors({});
      setFormData({
        globalDepartmentId: '',
        customName: '',
        description: '',
        isActive: true
      });
      loadAvailableDepartments();
    }
  }, [isOpen]);
  const loadAvailableDepartments = async () => {
    try {
      setLoadingDepts(true);
      const list = await apiService.getGlobalDepartments({
        availableOnly: true
      });
      setAvailableDepartments(list);
      if (list.length > 0) {
        setFormData(prev => ({
          ...prev,
          globalDepartmentId: list[0].id
        }));
      }
    } catch (err) {
      console.error('Failed to load global departments:', err);
      setApiError(err.message || 'Failed to load available global departments');
    } finally {
      setLoadingDepts(false);
    }
  };
  const handleChange = e => {
    const {
      name,
      value,
      type,
      checked
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };
  const validate = () => {
    const errors = {};
    if (!formData.globalDepartmentId) {
      errors.globalDepartmentId = 'Please select a global department to assign';
    }
    return errors;
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setApiError(null);
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiService.assignDepartment({
        globalDepartmentId: parseInt(formData.globalDepartmentId, 10),
        customName: formData.customName.trim() || undefined,
        description: formData.description.trim() || undefined,
        isActive: Boolean(formData.isActive)
      });
      onAssigned(res.data);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to assign department');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-xl shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Assign Department to Hospital
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Select from verified active departments in the Global Department Master
            </p>
          </div>
          <button onClick={onClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 leading-none py-1 px-2">
            ×
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-6">
            {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-[18px]">
                <strong>Error:</strong> {apiError}
              </div>}

            {loadingDepts ? <div className="text-center py-[30px] px-0 text-slate-500 text-sm">
                Loading available global departments...
              </div> : availableDepartments.length === 0 ? <div className="text-center py-[30px] px-4 bg-slate-50 rounded-lg border border-dashed border-slate-300 text-slate-600">
                <p className="mb-2 font-semibold text-sm">
                  No Unassigned Departments Available
                </p>
                <p className="m-0 text-xs text-slate-500">
                  All active departments from the Global Department Master have already been assigned to your hospital tenant.
                </p>
              </div> : <div className="flex flex-col gap-4">
                {/* Global Department Select */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Select Global Department <span className="text-red-600">*</span>
                  </label>
                  <select name="globalDepartmentId" value={formData.globalDepartmentId} onChange={handleChange} className={"w-full py-[9px] px-3 rounded-md text-sm box-border bg-white" + " " + (formErrors.globalDepartmentId ? "border border-red-600" : "border border-slate-300")}>
                    <option value="">-- Choose a Global Department --</option>
                    {availableDepartments.map(dept => <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>)}
                  </select>
                  {formErrors.globalDepartmentId && <span className="text-red-600 text-xs">
                      {formErrors.globalDepartmentId}
                    </span>}
                  <span className="text-[11px] text-slate-500 block mt-1">
                    Departments already assigned to your hospital are automatically excluded.
                  </span>
                </div>

                {/* Custom Name */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Custom Hospital Department Name (Optional)
                  </label>
                  <input type="text" name="customName" value={formData.customName} onChange={handleChange} placeholder="e.g. Heart & Vascular Center" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                  <span className="text-[11px] text-slate-500 block mt-1">
                    Optional hospital-specific display name. If left blank, the standard global name is used.
                  </span>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Hospital Department Notes / Description
                  </label>
                  <textarea name="description" rows={3} value={formData.description} onChange={handleChange} placeholder="e.g. Wing B, 3rd Floor; Handles inpatient cardiology consults" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border font-sans resize-y" />
                </div>

                {/* Status Toggle Checkbox */}
                <div className="flex items-center gap-2 pt-1">
                  <input type="checkbox" id="isActive" name="isActive" checked={formData.isActive} onChange={handleChange} className="w-4 h-4 cursor-pointer" />
                  <label htmlFor="isActive" className="text-xs text-slate-700 font-medium cursor-pointer">
                    Enable department for clinical operations immediately (Active)
                  </label>
                </div>
              </div>}
          </div>

          {/* Footer */}
          <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
            <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </LightButton>
            <LightButton variant="primary" onClick={handleSubmit} disabled={submitting || availableDepartments.length === 0}>
              {submitting ? 'Assigning...' : 'Assign Department'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}