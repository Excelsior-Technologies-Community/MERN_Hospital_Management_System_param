import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { createAdmissionApiService } from '../api/admissionApi';
export default function DoctorAdmitPatientModal({
  appointment,
  onClose,
  onSuccess
}) {
  const {
    user,
    token
  } = useAuth();
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const admissionApi = createAdmissionApiService(apiBase, token);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Form State
  const [admissionType, setAdmissionType] = useState('PLANNED');
  const [admissionReason, setAdmissionReason] = useState(appointment?.reason_for_visit ? `Admitted following OPD consultation: ${appointment.reason_for_visit}` : '');
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState(appointment?.reason_for_visit || '');
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [notes, setNotes] = useState('');

  // Meta options from server
  const [wards, setWards] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  useEffect(() => {
    let isMounted = true;
    async function fetchOptions() {
      try {
        setLoadingOptions(true);
        const res = await admissionApi.getAdmissionOptions();
        if (isMounted && res.success) {
          setWards(res.data.wards || []);
          setAvailableBeds(res.data.availableBeds || []);
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load ward and bed options');
      } finally {
        if (isMounted) setLoadingOptions(false);
      }
    }
    fetchOptions();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter beds according to selected ward
  const filteredBeds = selectedWardId ? availableBeds.filter(b => String(b.ward_id) === String(selectedWardId)) : availableBeds;
  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);
    if (!provisionalDiagnosis.trim()) {
      setError('Provisional diagnosis / clinical description is required for inpatient admission.');
      return;
    }
    if (!admissionReason.trim()) {
      setError('Admission reason is required.');
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        patientId: appointment.patient_id,
        appointmentId: appointment.id,
        admissionType,
        admissionReason: admissionReason.trim(),
        provisionalDiagnosis: provisionalDiagnosis.trim(),
        wardId: selectedWardId ? parseInt(selectedWardId, 10) : null,
        bedId: selectedBedId ? parseInt(selectedBedId, 10) : null,
        notes: notes.trim() || null
      };
      const res = await admissionApi.createAdmission(payload);
      if (res.success) {
        onSuccess(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to admit patient');
      }
    } catch (err) {
      setError(err.message || 'An unexpected error occurred during admission');
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏥</span>
            <div>
              <h2 className="text-lg font-bold text-slate-900 m-0">
                Initiate Inpatient (IPD) Admission
              </h2>
              <span className="text-xs text-slate-500">
                OPD Token #{appointment.token_number} • {appointment.patient_name} ({appointment.uhid})
              </span>
            </div>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="py-5 px-6 overflow-y-auto flex-1">
          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-xs mb-4">
              ⚠️ {error}
            </div>}

          {/* Patient Card Banner */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg py-3 px-4 mb-5 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3 text-xs">
            <div>
              <span className="text-slate-500 text-[11px] uppercase font-semibold">
                Patient
              </span>
              <div className="font-bold text-blue-900">{appointment.patient_name}</div>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] uppercase font-semibold">
                UHID
              </span>
              <div className="font-mono font-semibold text-primary-700">
                {appointment.uhid}
              </div>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] uppercase font-semibold">
                Gender
              </span>
              <div className="font-semibold text-slate-800">{appointment.gender || 'N/A'}</div>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] uppercase font-semibold">
                OPD Token
              </span>
              <div className="font-bold text-primary">#{appointment.token_number}</div>
            </div>
          </div>

          <form id="doctorAdmitForm" onSubmit={handleSubmit}>
            {/* Admission Type Toggle */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admission Type <span className="text-red-600">*</span>
              </label>
              <div className="flex gap-3">
                <label className={"flex-1 flex items-center gap-2 py-2.5 px-3.5 rounded-lg cursor-pointer text-xs font-semibold" + " " + (admissionType === 'PLANNED' ? "border-2 border-primary" : "border border-slate-300") + " " + (admissionType === 'PLANNED' ? "bg-sky-50" : "bg-white") + " " + (admissionType === 'PLANNED' ? "text-primary-700" : "text-slate-600")}>
                  <input type="radio" name="admissionType" value="PLANNED" checked={admissionType === 'PLANNED'} onChange={() => setAdmissionType('PLANNED')} />
                  📅 Planned / Elective Admission
                </label>

                <label className={"flex-1 flex items-center gap-2 py-2.5 px-3.5 rounded-lg cursor-pointer text-xs font-semibold" + " " + (admissionType === 'EMERGENCY' ? "border-2 border-red-600" : "border border-slate-300") + " " + (admissionType === 'EMERGENCY' ? "bg-red-50" : "bg-white") + " " + (admissionType === 'EMERGENCY' ? "text-red-800" : "text-slate-600")}>
                  <input type="radio" name="admissionType" value="EMERGENCY" checked={admissionType === 'EMERGENCY'} onChange={() => setAdmissionType('EMERGENCY')} />
                  🚨 Emergency Admission
                </label>
              </div>
            </div>

            {/* Provisional Diagnosis */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Provisional Diagnosis / Clinical Indication <span className="text-red-600">*</span>
              </label>
              <textarea rows={2} required value={provisionalDiagnosis} onChange={e => setProvisionalDiagnosis(e.target.value)} placeholder="e.g. Acute exacerbation of COPD, severe lobar pneumonia, unstable vitals..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
            </div>

            {/* Admission Reason */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reason for Inpatient Admission <span className="text-red-600">*</span>
              </label>
              <textarea rows={2} required value={admissionReason} onChange={e => setAdmissionReason(e.target.value)} placeholder="Reason requiring inpatient care, intravenous therapy, or close continuous monitoring..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
            </div>

            {/* Ward & Bed Allocation */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              {/* Ward Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Target Ward / Unit (Optional)
                </label>
                <select value={selectedWardId} onChange={e => {
                setSelectedWardId(e.target.value);
                setSelectedBedId('');
              }} disabled={loadingOptions} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border bg-white">
                  <option value="">-- Assign Ward Later / At Desk --</option>
                  {wards.map(w => <option key={w.id} value={w.id}>
                      {w.name} ({w.ward_type}) - Fl. {w.floor_number || '1'}
                    </option>)}
                </select>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Leave blank if bed will be allocated by reception desk.
                </span>
              </div>

              {/* Bed Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Available Bed
                </label>
                <select value={selectedBedId} onChange={e => setSelectedBedId(e.target.value)} disabled={loadingOptions || filteredBeds.length === 0} className={"w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border" + " " + (filteredBeds.length === 0 ? "bg-slate-100" : "bg-white")}>
                  <option value="">
                    {selectedWardId && filteredBeds.length === 0 ? 'No available beds in this ward' : '-- Select Available Bed --'}
                  </option>
                  {filteredBeds.map(b => <option key={b.id} value={b.id}>
                      Bed #{b.bed_number} ({b.ward_name}) - ₹{parseFloat(b.daily_charge).toFixed(0)}/day
                    </option>)}
                </select>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {filteredBeds.length} bed(s) currently available
                </span>
              </div>
            </div>

            {/* Admission Directives / Notes */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Initial Clinical Instructions / Nursing Directives (Optional)
              </label>
              <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Start IV NS @ 75ml/hr, monitor oxygen saturation q1h, continuous cardiac telemetry..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} disabled={submitting} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="submit" form="doctorAdmitForm" disabled={submitting} className={"py-2 px-5 rounded-md border-0 bg-purple-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
            {submitting ? 'Admitting...' : '🏥 Confirm IPD Admission'}
          </button>
        </div>
      </div>
    </div>;
}