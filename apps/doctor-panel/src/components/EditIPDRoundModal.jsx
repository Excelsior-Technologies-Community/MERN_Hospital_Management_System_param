import React, { useState, useEffect } from 'react';
export default function EditIPDRoundModal({
  isOpen,
  onClose,
  onSuccess,
  round,
  apiService
}) {
  const [patientCondition, setPatientCondition] = useState('Stable');
  const [clinicalDescription, setClinicalDescription] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen && round) {
      setError('');
      setPatientCondition(round.patient_condition || 'Stable');
      setClinicalDescription(round.clinical_description || '');
      setTreatmentPlan(round.treatment_plan || '');
      setNotes(round.notes || '');
    }
  }, [isOpen, round]);
  const handleSubmit = async e => {
    e.preventDefault();
    if (!clinicalDescription.trim()) {
      setError('Clinical description cannot be empty.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await apiService.updateRound(round.id, {
        clinicalDescription: clinicalDescription.trim(),
        treatmentPlan: treatmentPlan.trim() || undefined,
        notes: notes.trim() || undefined,
        patientCondition
      });
      onSuccess(`Round #${round.id} updated successfully.`);
      onClose();
    } catch (err) {
      console.error('Failed to update round:', err);
      setError(err.message || 'Failed to update round');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !round) return null;
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-4 px-5 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-base font-bold text-slate-900">
              ✏️ Edit Clinical Round Notes
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Round #{round.id} ({round.round_type?.replace('_', ' ')}) • {new Date(round.round_date_time).toLocaleString()}
            </p>
          </div>
          <button onClick={onClose} className="border-0 bg-transparent text-lg cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5">
          {error && <div className="py-2.5 px-3.5 bg-red-50 border border-red-300 rounded-md text-red-800 text-xs mb-4">
              ⚠️ {error}
            </div>}

          {/* Vitals Summary Card (Read-only for audit preservation) */}
          <div className="py-2.5 px-3.5 bg-slate-100 rounded-md text-xs mb-4 text-slate-700">
            <strong>Recorded Vitals:</strong> BP {round.blood_pressure} | Temp {round.temperature_f}°F | SpO2 {round.spo2_percentage}% | HR {round.heart_rate} bpm
          </div>

          {/* Patient Condition */}
          <div className="mb-3.5">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Patient Condition
            </label>
            <select value={patientCondition} onChange={e => setPatientCondition(e.target.value)} className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs bg-white">
              <option value="Stable">Stable</option>
              <option value="Critical">Critical</option>
              <option value="Improving">Improving</option>
              <option value="Ready for Discharge">Ready for Discharge</option>
            </select>
          </div>

          {/* Clinical Description */}
          <div className="mb-3.5">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Clinical Description & Observations <span className="text-red-500">*</span>
            </label>
            <textarea rows={3} value={clinicalDescription} onChange={e => setClinicalDescription(e.target.value)} required className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border font-sans" />
          </div>

          {/* Treatment Plan */}
          <div className="mb-3.5">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Treatment Plan / Orders
            </label>
            <textarea rows={2} value={treatmentPlan} onChange={e => setTreatmentPlan(e.target.value)} className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border font-sans" />
          </div>

          {/* Notes */}
          <div className="mb-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nursing Notes
            </label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border font-sans" />
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={onClose} disabled={submitting} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={"py-2 px-[18px] rounded-md border-0 bg-primary text-white text-xs font-semibold cursor-pointer" + " " + (submitting ? "opacity-70" : "opacity-100")}>
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}