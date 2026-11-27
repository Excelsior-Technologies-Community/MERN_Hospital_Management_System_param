import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export function ConfirmStatusModal({
  isOpen,
  onClose,
  hospital,
  onStatusChanged,
  apiService
}) {
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  if (!isOpen || !hospital) return null;
  const currentStatus = hospital.status || 'ACTIVE';
  const targetStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  const isDeactivating = targetStatus === 'INACTIVE';
  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      setApiError(null);
      await apiService.updateHospitalStatus(hospital.id, targetStatus);
      if (onStatusChanged) onStatusChanged(hospital.id, targetStatus);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to update hospital status');
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200 font-sans">
        <div className={`px-6 py-5 border-b flex items-center gap-3 ${isDeactivating ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
          <div className={"w-9 h-9 rounded-full flex items-center justify-center font-bold text-lg" + " " + (isDeactivating ? "bg-red-100" : "bg-green-100") + " " + (isDeactivating ? "text-red-600" : "text-green-600")}>
            !
          </div>
          <div>
            <h3 className={"m-0 text-base font-semibold" + " " + (isDeactivating ? "text-red-800" : "text-green-800")}>
              {isDeactivating ? 'Deactivate Hospital Tenant?' : 'Activate Hospital Tenant?'}
            </h3>
            <span className={"text-xs" + " " + (isDeactivating ? "text-red-700" : "text-green-700")}>
              Confirm state change for {hospital.name} ({hospitalm.code})
            </span>
          </div>
        </div>

        <div className="py-5 px-6">
          {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-2.5 px-3.5 text-xs mb-4">
              <strong>Error:</strong> {apiError}
            </div>}

          <p className="mb-3 text-sm text-slate-700 leading-relaxed">
            {isDeactivating ? <>
                Are you sure you want to <strong>DEACTIVATE</strong> this hospital? While inactive,
                staff, doctors, and patients associated with this hospital will have restricted operations.
              </> : <>
                Are you sure you want to <strong>ACTIVATE</strong> this hospital? Active hospitals
                can perform operations, consultations, admissions, and billing normally.
              </>}
          </p>

          <div className="bg-slate-50 rounded-md py-3 px-3.5 text-xs text-slate-600 border border-slate-200">
            <div><strong>Hospital:</strong> {hospital.name}</div>
            <div><strong>Code:</strong> {hospital.code}</div>
            <div><strong>Current Status:</strong> {currentStatus} → <strong>New Status:</strong> {targetStatus}</div>
          </div>
        </div>

        <div className="py-3.5 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
          <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </LightButton>
          <button type="button" onClick={handleConfirm} disabled={submitting} className={"py-2 px-4 text-sm font-medium rounded-md text-white transition-all" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer") + " " + (isDeactivating ? "border border-red-600" : "border border-green-600") + " " + (isDeactivating ? "bg-red-600" : "bg-green-600")}>
            {submitting ? 'Updating...' : isDeactivating ? 'Confirm Deactivation' : 'Confirm Activation'}
          </button>
        </div>
      </div>
    </div>;
}