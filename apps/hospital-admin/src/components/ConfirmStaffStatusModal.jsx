import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export function ConfirmStaffStatusModal({
  isOpen,
  onClose,
  staff,
  onStatusChanged,
  apiService
}) {
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  if (!isOpen || !staff) return null;
  const isCurrentlyActive = staff.account_status === 'ACTIVE';
  const willDeactivate = isCurrentlyActive;
  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      setApiError(null);
      const newActive = !willDeactivate;
      await apiService.updateStaffStatus(staff.id, newActive);
      if (onStatusChanged) onStatusChanged(staff.id, newActive);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to update staff status');
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden font-sans">
        <div className={"py-5 px-6 flex items-center gap-3" + " " + (willDeactivate ? "bg-red-50" : "bg-green-50") + " " + (willDeactivate ? "border-b border-red-200" : "border-b border-green-200")}>
          <div className="text-2xl">{willDeactivate ? '⚠️' : '✅'}</div>
          <div>
            <h3 className={"text-base font-bold m-0" + " " + (willDeactivate ? "text-red-800" : "text-green-800")}>
              {willDeactivate ? 'Deactivate Staff Member' : 'Activate Staff Member'}
            </h3>
            <p className={"text-xs mt-0.5" + " " + (willDeactivate ? "text-red-700" : "text-green-700")}>
              Confirmation required
            </p>
          </div>
        </div>

        <div className="py-5 px-6">
          {apiError && <div className="bg-red-50 border border-red-200 text-red-800 py-2.5 px-3.5 rounded-md text-xs mb-4">
              {apiError}
            </div>}

          <p className="text-sm text-slate-700 leading-relaxed mb-3">
            Are you sure you want to {willDeactivate ? 'deactivate' : 'activate'} the account for{' '}
            <strong>{staff.full_name}</strong> (Employee ID: {staff.employee_code})?
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg py-3 px-4 text-xs text-slate-500">
            {willDeactivate ? <span>
                Deactivating this staff member will revoke their access to the Hospital Staff Panel immediately.
              </span> : <span>
                Activating this staff member will restore their operational permissions and allow portal login.
              </span>}
          </div>
        </div>

        <div className="py-3.5 px-6 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
          <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </LightButton>
          <LightButton variant={willDeactivate ? 'danger' : 'primary'} onClick={handleConfirm} disabled={submitting}>
            {submitting ? willDeactivate ? 'Deactivating...' : 'Activating...' : willDeactivate ? 'Yes, Deactivate Staff' : 'Yes, Activate Staff'}
          </LightButton>
        </div>
      </div>
    </div>;
}