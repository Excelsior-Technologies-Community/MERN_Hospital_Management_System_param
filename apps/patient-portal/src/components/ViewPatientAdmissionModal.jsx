import React, { useState, useEffect } from 'react';
export default function ViewPatientAdmissionModal({
  isOpen,
  onClose,
  admissionId,
  admissionApi
}) {
  const [admission, setAdmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!isOpen || !admissionId) return;
    let isMounted = true;
    async function fetchDetails() {
      try {
        setLoading(true);
        setError(null);
        const res = await admissionApi.getAdmissionById(admissionId);
        if (isMounted && res.success) {
          setAdmission(res.data);
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load admission details');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchDetails();
    return () => {
      isMounted = false;
    };
  }, [isOpen, admissionId]);
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏥</span>
            <div>
              <h2 className="text-lg font-bold text-slate-900 m-0">
                Inpatient Stay Details
              </h2>
              {admission && <span className="text-xs text-primary font-mono font-semibold">
                  Admission #{admission.admission_number}
                </span>}
            </div>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? <div className="p-10 text-center text-slate-500">
              Loading admission details...
            </div> : error ? <div className="bg-red-50 border border-red-200 text-red-800 py-3 px-4 rounded-lg">
              ⚠️ {error}
            </div> : !admission ? <div className="text-center text-slate-500">No admission record found.</div> : <div className="flex flex-col gap-5">
              {/* Overview Cards */}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">Status</span>
                  <div>
                    <span className={"inline-block mt-1 py-[3px] px-2.5 rounded-full text-xs font-bold" + " " + (admission.status === 'ADMITTED' ? "bg-emerald-50" : "bg-slate-100") + " " + (admission.status === 'ADMITTED' ? "text-emerald-700" : "text-slate-600") + " " + (admission.status === 'ADMITTED' ? "border border-emerald-200" : "border border-slate-300")}>
                      {admission.status === 'ADMITTED' ? '🏥 CURRENTLY INPATIENT' : `🏁 ${admission.status}`}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">Admitted On</span>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {new Date(admission.admission_date).toLocaleString()}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">Admitting Doctor</span>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {admission.doctor_name}
                  </div>
                  <div className="text-xs text-slate-500">{admission.doctor_specialization}</div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">Ward & Bed</span>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {admission.ward_name ? `${admission.ward_name}` : 'Unassigned'}
                  </div>
                  <div className="text-xs text-emerald-600 font-semibold">
                    {admission.bed_number ? `Bed #${admission.bed_number}` : ''}
                  </div>
                </div>
              </div>

              {/* Diagnosis */}
              <div className="border border-slate-200 rounded-xl p-4">
                <h4 className="mb-1.5 text-xs font-bold text-slate-700 uppercase">
                  🩺 Provisional Diagnosis / Indication
                </h4>
                <div className="text-sm text-slate-900 bg-slate-50 py-2.5 px-3.5 rounded-md">
                  {admission.provisional_diagnosis || 'None specified'}
                </div>
              </div>

              {/* Discharge Summary (if discharged) */}
              {admission.status === 'DISCHARGED' && <div className="bg-green-50 border border-green-200 rounded-xl py-4 px-5">
                  <h4 className="mb-2 text-xs font-bold text-green-800 uppercase">
                    📋 Discharge Summary & Home Care Instructions
                  </h4>
                  <div className="text-xs text-green-700 mb-2">
                    Discharged on: <strong>{new Date(admission.discharge_date).toLocaleString()}</strong> by{' '}
                    <strong>{admission.discharge_doctor_name || admission.doctor_name}</strong>
                  </div>
                  <div className="bg-white py-3 px-3.5 rounded-md border border-green-100 text-xs text-emerald-900 whitespace-pre-wrap leading-relaxed">
                    {admission.discharge_summary}
                  </div>
                </div>}

              {/* Bed Assignment History */}
              {Array.isArray(admission.bed_history) && admission.bed_history.length > 0 && <div>
                  <h4 className="mb-2 text-xs font-bold text-slate-700 uppercase">
                    🛏️ Bed Stay Timeline
                  </h4>
                  <table className="w-full border-collapse text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2 px-2.5">Ward</th>
                        <th className="py-2 px-2.5">Bed #</th>
                        <th className="py-2 px-2.5">From</th>
                        <th className="py-2 px-2.5">To</th>
                      </tr>
                    </thead>
                    <tbody>
                      {admission.bed_history.map(bh => <tr key={bh.id} className="border-b border-slate-100">
                          <td className="py-2 px-2.5 font-semibold">{bh.ward_name}</td>
                          <td className="py-2 px-2.5 font-mono">Bed #{bh.bed_number}</td>
                          <td className="py-2 px-2.5">{new Date(bh.assigned_from).toLocaleString()}</td>
                          <td className="py-2 px-2.5">
                            {bh.assigned_to ? new Date(bh.assigned_to).toLocaleString() : 'Current Occupancy'}
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}

              {/* Daily Doctor Rounds & Clinical Progression */}
              {Array.isArray(admission.daily_rounds) && admission.daily_rounds.length > 0 && <div>
                  <h4 className="mb-2.5 text-xs font-bold text-slate-700 uppercase">
                    🩺 Doctor Daily Rounds & Inpatient Prescriptions ({admission.daily_rounds.length})
                  </h4>
                  <div className="flex flex-col gap-3">
                    {admission.daily_rounds.map(round => <div key={round.id} className="border border-slate-200 rounded-lg py-3 px-3.5 bg-slate-50">
                        <div className="flex justify-between items-center mb-2 flex-wrap gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs">
                              {round.round_type?.replace(/_/g, ' ')}
                            </span>
                            <span className="text-xs text-slate-500">
                              by Dr. {round.doctor_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={"py-0.5 px-2 rounded-xl text-[11px] font-bold" + " " + (round.patient_condition === 'Critical' ? "bg-red-50" : "bg-emerald-50") + " " + (round.patient_condition === 'Critical' ? "text-red-600" : "text-emerald-600") + " " + (round.patient_condition === 'Critical' ? "border border-red-300" : "border border-emerald-200")}>
                              {round.patient_condition || 'Stable'}
                            </span>
                            <span className="text-xs text-slate-500">
                              {new Date(round.round_date_time).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Vitals */}
                        <div className="flex gap-3 flex-wrap mb-2 text-xs text-slate-700 bg-white py-1.5 px-2.5 rounded-md border border-slate-100">
                          {round.blood_pressure && <span><strong>BP:</strong> {round.blood_pressure}</span>}
                          {round.temperature_f && <span><strong>Temp:</strong> {round.temperature_f}°F</span>}
                          {round.spo2_percentage && <span><strong>SpO2:</strong> {round.spo2_percentage}%</span>}
                          {round.heart_rate && <span><strong>HR:</strong> {round.heart_rate} bpm</span>}
                        </div>

                        {/* Clinical observations / notes */}
                        {round.clinical_description && <div className="text-xs text-slate-700 mb-1.5">
                            <strong>Clinical Assessment:</strong> {round.clinical_description}
                          </div>}
                        {round.treatment_plan && <div className="text-xs text-primary-700 mb-1.5">
                            <strong>Treatment Plan:</strong> {round.treatment_plan}
                          </div>}

                        {/* Prescribed Inpatient Medicines */}
                        {Array.isArray(round.prescriptions) && round.prescriptions.length > 0 && <div className="mt-2 border-t border-slate-200 pt-2">
                            <span className="text-[11px] font-bold text-slate-600 uppercase">
                              💊 Prescribed Inpatient Medicines:
                            </span>
                            <ul className="mt-1 pl-[18px] text-xs text-slate-700">
                              {round.prescriptions.map((rx, idx) => <li key={idx}>
                                  <strong>{rx.medicine_name}</strong> — {rx.dosage || 'Standard dose'} • {rx.frequency} • {rx.duration_days} days • {rx.meal_timing?.replace(/_/g, ' ')}
                                  {rx.instructions ? ` (${rx.instructions})` : ''}
                                </li>)}
                            </ul>
                          </div>}
                      </div>)}
                  </div>
                </div>}
            </div>}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-end">
          <button onClick={onClose} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>;
}