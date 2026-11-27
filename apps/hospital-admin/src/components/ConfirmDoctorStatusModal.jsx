import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export function ConfirmDoctorStatusModal({
  isOpen,
  onClose,
  doctor,
  onStatusChanged,
  apiService
}) {
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  if (!isOpen || !doctor) return null;
  const isCurrentlyActive = doctor.account_status === 'ACTIVE';
  const willDeactivate = isCurrentlyActive;
  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      setApiError(null);
      const newActive = !willDeactivate;
      await apiService.updateDoctorStatus(doctor.id, newActive);
      if (onStatusChanged) onStatusChanged(doctor.id, newActive);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to update doctor status');
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden font-sans">
        <div className={"py-5 px-6 flex items-center gap-3" + " " + (willDeactivate ? "bg-red-50" : "bg-green-50") + " " + (willDeactivate ? "border-b border-red-200" : "border-b border-green-200")}>
          <div className={"w-9 h-9 rounded-full flex items-center justify-center font-bold text-lg" + " " + (willDeactivate ? "bg-red-100" : "bg-green-100") + " " + (willDeactivate ? "text-red-600" : "text-green-600")}>
            !
          </div>
          <div>
            <h3 className={"m-0 text-base font-semibold" + " " + (willDeactivate ? "text-red-800" : "text-green-800")}>
              {willDeactivate ? 'Deactivate Doctor Account?' : 'Activate Doctor Account?'}
            </h3>
            <span className={"text-xs" + " " + (willDeactivate ? "text-red-700" : "text-green-700")}>
              Confirm account status change for Dr. {doctor.full_name}
            </span>
          </div>
        </div>

        <div className="py-5 px-6">
          {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-2.5 px-3.5 text-xs mb-4">
              <strong>Error:</strong> {apiError}
            </div>}

          <p className="mb-3 text-sm text-slate-700 leading-relaxed">
            {willDeactivate ? <>
                Are you sure you want to <strong>DEACTIVATE</strong> Dr.{' '}
                <strong>{doctor.full_name}</strong>? While deactivated, the doctor will not be
                able to log into the Doctor Portal, accept new appointments, or conduct consultations.
              </> : <>
                Are you sure you want to <strong>ACTIVATE</strong> Dr.{' '}
                <strong>{doctor.full_name}</strong>? Active doctors are enabled for patient
                appointments, consultation rosters, and prescription entries.
              </>}
          </p>

          <div className="bg-slate-50 rounded-md py-3 px-3.5 text-xs text-slate-600 border border-slate-200">
            <div>
              <strong>Doctor:</strong> Dr. {doctor.full_name}
            </div>
            <div>
              <strong>Department:</strong> {doctor.department_name}
            </div>
            <div>
              <strong>Current Status:</strong> {doctor.account_status} →{' '}
              <strong>New Status:</strong> {willDeactivate ? 'INACTIVE' : 'ACTIVE'}
            </div>
          </div>
        </div>

        <div className="py-3.5 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
          <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </LightButton>
          <button type="button" onClick={handleConfirm} disabled={submitting} className={"py-2 px-4 text-sm font-medium rounded-md text-white transition-all" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer") + " " + (willDeactivate ? "border border-red-600" : "border border-green-600") + " " + (willDeactivate ? "bg-red-600" : "bg-green-600")}>
            {submitting ? 'Updating...' : willDeactivate ? 'Confirm Deactivation' : 'Confirm Activation'}
          </button>
        </div>
      </div>
    </div>;
}