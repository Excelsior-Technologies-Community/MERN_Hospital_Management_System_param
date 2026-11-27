import React, { useState, useEffect } from 'react';
import { StatusBadge, LightButton } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
export function ViewDepartmentModal({
  isOpen,
  onClose,
  departmentId,
  onEdit,
  apiService
}) {
  const [department, setDepartment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && departmentId) {
      loadDepartmentDetails();
    }
  }, [isOpen, departmentId]);
  const loadDepartmentDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getHospitalDepartmentById(departmentId);
      setDepartment(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load department details');
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-xl shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              {department ? department.display_name : 'Department Details'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Global Code: <strong className="text-primary">{department?.global_code || '...'}</strong>
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 py-1 px-2">
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading && <div className="text-center py-[30px] px-0 text-slate-500">
              Loading department profile...
            </div>}

          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm">
              {error}
            </div>}

          {department && !loading && <div className="flex flex-col gap-5">
              {/* Status Header Bar */}
              <div className="flex items-center justify-between py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600 font-medium">Status:</span>
                  <StatusBadge status={department.is_active ? 'active' : 'neutral'} label={department.is_active ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <LightButton variant="secondary" onClick={() => {
              onClose();
              onEdit(department);
            }} className="py-1 px-3 text-xs">
                  Edit Settings
                </LightButton>
              </div>

              {/* Information Cards */}
              <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px] uppercase">
                    Global Department Reference
                  </span>
                  <strong className="text-slate-900 text-sm">
                    {department.global_name} ({department.global_code})
                  </strong>
                </div>

                {department.custom_name && <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Hospital-Specific Custom Name
                    </span>
                    <strong className="text-slate-900 text-sm">
                      {department.custom_name}
                    </strong>
                  </div>}

                <div>
                  <span className="text-slate-500 block text-[11px] uppercase">
                    Department Description & Notes
                  </span>
                  <p className="mt-1 text-slate-700 leading-relaxed">
                    {department.description || department.global_description || 'No additional description provided.'}
                  </p>
                </div>
              </div>

              {/* Metadata */}
              <div className="text-xs text-slate-400 flex justify-between border-t border-slate-100 pt-3">
                <span>Assigned: {formatDate(department.created_at)}</span>
                {department.creator_name && <span>By: {department.creator_name}</span>}
                {department.updated_at && <span>Updated: {formatDate(department.updated_at)}</span>}
              </div>
            </div>}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 border-t border-slate-200 flex items-center justify-end bg-slate-50">
          <LightButton variant="secondary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>
    </div>;
}