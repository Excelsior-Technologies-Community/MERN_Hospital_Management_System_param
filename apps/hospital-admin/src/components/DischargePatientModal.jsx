import React, { useState } from 'react';
export default function DischargePatientModal({
  isOpen,
  onClose,
  admission,
  admissionApi,
  onSuccess
}) {
  const [dischargeSummary, setDischargeSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  if (!isOpen || !admission) return null;
  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);
    if (!dischargeSummary.trim()) {
      setError('A clinical discharge summary is required to complete inpatient discharge.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await admissionApi.dischargePatient(admission.id, {
        dischargeSummary: dischargeSummary.trim()
      });
      if (res.success) {
        onSuccess(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to discharge patient');
      }
    } catch (err) {
      setError(err.message || 'Error occurred while processing discharge');
    } finally {
      setSubmitting(false);
    }
  };
  return <div onClick={onClose} className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div onClick={e => e.stopPropagation()} className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-red-50">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏁</span>
            <div>
              <h2 className="text-lg font-bold text-red-800 m-0">
                Patient Discharge Clearance
              </h2>
              <span className="text-xs text-red-700">
                Admission #{admission.admission_number} • {admission.patient_name} ({admission.patient_uhid})
              </span>
            </div>
          </div>
          <button onClick={onClose} className="border-0 bg-transparent text-xl cursor-pointer text-red-800">
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="py-5 px-6 overflow-y-auto flex-1">
          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-xs mb-4">
              ⚠️ {error}
            </div>}

          {/* Quick Notice */}
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg py-3 px-3.5 text-xs mb-4">
            ℹ️ Discharging will mark the admission as <strong>DISCHARGED</strong> and automatically release Bed #{admission.bed_number || 'current bed'} back to <strong>AVAILABLE</strong> in the hospital inventory.
          </div>

          <form id="dischargeForm" onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Clinical Discharge Summary & Take-Home Instructions <span className="text-red-600">*</span>
              </label>
              <textarea rows={5} required value={dischargeSummary} onChange={e => setDischargeSummary(e.target.value)} placeholder="Document clinical recovery status, vital stability, discharge medications, dietary directives, and post-discharge follow-up schedule..." className="w-full py-2.5 px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} disabled={submitting} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="submit" form="dischargeForm" disabled={submitting} className={"py-2 px-5 rounded-md border-0 bg-red-600 text-white text-xs font-semibold" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
            {submitting ? 'Discharging...' : '🏁 Confirm & Release Bed'}
          </button>
        </div>
      </div>
    </div>;
}