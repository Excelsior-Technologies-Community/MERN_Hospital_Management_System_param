import React, { useState, useEffect } from 'react';
import { StatusBadge } from '@hms/shared-ui';
export default function IPDRoundsHistoryModal({
  isOpen,
  onClose,
  admissionId,
  apiService,
  onOpenRecordRound,
  onOpenEditRound
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen && admissionId) {
      loadRounds();
    }
  }, [isOpen, admissionId]);
  async function loadRounds() {
    try {
      setLoading(true);
      setError('');
      const res = await apiService.getAdmissionRounds(admissionId);
      setData(res.data);
    } catch (err) {
      console.error('Failed to load admission rounds:', err);
      setError(err.message || 'Failed to load daily rounds');
    } finally {
      setLoading(false);
    }
  }
  const formatRoundTypeLabel = type => {
    switch (type) {
      case 'MORNING_ROUND':
        return '🌅 Morning Round';
      case 'EVENING_VISIT':
        return '🌆 Evening Visit';
      case 'EMERGENCY_REVIEW':
        return '🚨 Emergency Review';
      case 'SPECIALIST_REVIEW':
        return '🩺 Specialist Review';
      case 'OTHER':
      default:
        return '📋 Clinical Review';
    }
  };
  const getConditionColor = cond => {
    switch (cond) {
      case 'Critical':
        return 'bg-red-50 text-red-600 border border-red-300';
      case 'Improving':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'Ready for Discharge':
        return 'bg-purple-50 text-purple-700 border border-purple-200';
      case 'Stable':
      default:
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    }
  };
  if (!isOpen) return null;
  const admission = data?.admission;
  const rounds = data?.rounds || [];
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                🏥 Inpatient Daily Rounds History
              </h3>
              {admission && <StatusBadge status={admission.status} />}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Patient: <strong>{admission?.patient_name}</strong> (UHID: {admission?.patient_uhid}) | Adm #{admission?.admission_number}
            </p>
          </div>

          <div className="flex gap-2.5 items-center">
            {admission?.status === 'ADMITTED' && <button onClick={() => onOpenRecordRound(admission)} className="py-[7px] px-3.5 bg-primary text-white rounded-md border-0 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                ➕ Record Round
              </button>}
            <button onClick={onClose} className="border-0 bg-transparent text-xl cursor-pointer text-slate-500">
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {error && <div className="py-3 px-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs mb-[18px]">
              ⚠️ {error}
            </div>}

          {loading ? <div className="text-center p-[50px] text-slate-500">
              Loading clinical rounds history...
            </div> : admission ? <div>
              {/* Admission Info Banner */}
              <div className="grid grid-cols-4 gap-3 py-3 px-4 bg-slate-50 border border-slate-200 rounded-lg mb-6 text-xs">
                <div>
                  <span className="text-slate-500">Ward & Bed:</span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {admission.ward_name || 'Unassigned'} ({admission.bed_number ? `Bed #${admission.bed_number}` : 'No Bed'})
                  </div>
                </div>

                <div>
                  <span className="text-slate-500">Admitting Doctor:</span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {admission.admitting_doctor_name || 'Consultant'}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500">Admission Date:</span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {new Date(admission.admission_date).toLocaleString()}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500">Provisional Diagnosis:</span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {admission.provisional_diagnosis}
                  </div>
                </div>
              </div>

              {/* Rounds Timeline */}
              <h4 className="mb-4 text-sm font-bold text-slate-800">
                📋 Daily Consultation Timeline ({rounds.length} {rounds.length === 1 ? 'round' : 'rounds'} recorded)
              </h4>

              {rounds.length === 0 ? <div className="py-10 px-5 text-center border border-dashed border-slate-300 rounded-lg text-slate-500">
                  <div className="text-3xl mb-2">🩺</div>
                  <div className="text-sm font-semibold text-slate-900">
                    No daily consultation rounds recorded yet
                  </div>
                  <p className="mt-1 mb-3 text-xs">
                    Record regular morning and evening rounds to monitor vitals, condition, and inpatient prescriptions.
                  </p>
                  {admission.status === 'ADMITTED' && <button onClick={() => onOpenRecordRound(admission)} className="py-2 px-4 bg-primary text-white rounded-md border-0 text-xs font-semibold cursor-pointer">
                      Record First Round
                    </button>}
                </div> : <div className="flex flex-col gap-[18px]">
                  {rounds.map((round, idx) => {
              const condStyle = getConditionColor(round.patient_condition);
              const rxCount = round.prescriptions?.reduce((acc, rx) => acc + (rx.items?.length || 0), 0) || 0;
              return <div key={round.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                        {/* Round Card Header */}
                        <div className="py-3 px-[18px] bg-slate-50 border-b border-slate-200 flex justify-between items-center flex-wrap gap-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="py-1 px-2.5 rounded-md bg-sky-100 text-primary-700 text-xs font-bold">
                              {formatRoundTypeLabel(round.round_type)}
                            </span>

                            <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${condStyle}`}>
                              Condition: {round.patient_condition}
                            </span>

                            <span className="text-xs text-slate-500">
                              📅 {new Date(round.round_date_time).toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <span className="text-xs text-slate-700 font-medium">
                              Dr. {round.doctor_name} ({round.doctor_specialization || 'Consultant'})
                            </span>
                            <button onClick={() => onOpenEditRound(round)} className="py-1 px-2 text-[11px] rounded border border-slate-300 bg-white text-slate-600 cursor-pointer">
                              ✏️ Edit
                            </button>
                          </div>
                        </div>

                        {/* Round Body */}
                        <div className="py-4 px-[18px]">
                          {/* Vitals Ribbon */}
                          <div className="flex gap-4 flex-wrap py-2.5 px-3.5 bg-slate-100 rounded-md mb-3.5 text-xs">
                            <div>
                              <span className="text-slate-500">BP: </span>
                              <strong className="text-slate-900">{round.blood_pressure}</strong> mmHg
                            </div>
                            <div>
                              <span className="text-slate-500">Temp: </span>
                              <strong className="text-slate-900">{Number(round.temperature_f).toFixed(1)}°F</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">SpO2: </span>
                              <strong className={round.spo2_percentage < 94 ? "text-red-600" : "text-emerald-700"}>
                                {round.spo2_percentage}%
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Heart Rate: </span>
                              <strong className="text-slate-900">{round.heart_rate} bpm</strong>
                            </div>
                          </div>

                          {/* Clinical Description */}
                          <div className="mb-3 text-xs">
                            <div className="font-semibold text-slate-700 mb-1">
                              Clinical Observations:
                            </div>
                            <div className="text-slate-900 whitespace-pre-wrap leading-relaxed">
                              {round.clinical_description}
                            </div>
                          </div>

                          {/* Treatment Plan & Notes */}
                          {(round.treatment_plan || round.notes) && <div className="grid grid-cols-2 gap-3.5 mb-3.5 text-xs">
                              {round.treatment_plan && <div className="p-2.5 bg-slate-50 rounded-md border border-slate-200">
                                  <div className="font-semibold text-primary mb-0.5">
                                    Inpatient Treatment Orders:
                                  </div>
                                  <div className="text-slate-700">{round.treatment_plan}</div>
                                </div>}
                              {round.notes && <div className="p-2.5 bg-slate-50 rounded-md border border-slate-200">
                                  <div className="font-semibold text-slate-600 mb-0.5">
                                    Nursing / Clinical Notes:
                                  </div>
                                  <div className="text-slate-700">{round.notes}</div>
                                </div>}
                            </div>}

                          {/* Inpatient Prescriptions Table */}
                          {rxCount > 0 && <div className="mt-3 border-t border-slate-100 pt-3">
                              <div className="text-xs font-bold text-primary-700 mb-2">
                                💊 Inpatient Medications Prescribed ({rxCount}):
                              </div>
                              <table className="w-full border-collapse text-xs text-left">
                                <thead>
                                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                    <th className="py-1.5 px-2.5">Medication</th>
                                    <th className="py-1.5 px-2.5">Dosage</th>
                                    <th className="py-1.5 px-2.5">Frequency</th>
                                    <th className="py-1.5 px-2.5">Duration</th>
                                    <th className="py-1.5 px-2.5">Meal Timing</th>
                                    <th className="py-1.5 px-2.5">Instructions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {round.prescriptions.map(rx => rx.items?.map(item => <tr key={item.id} className="border-b border-slate-100">
                                        <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                          {item.brand_name}{' '}
                                          <span className="text-[11px] text-slate-500 font-normal">
                                            ({item.generic_name})
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-700">{item.dosage}</td>
                                        <td className="py-1.5 px-2.5 text-primary-700 font-semibold">
                                          {item.frequency}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-700">
                                          {item.duration_days} days ({item.total_quantity} qty)
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-600">
                                          {item.meal_timing ? item.meal_timing.replace('_', ' ') : '—'}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-500">
                                          {item.instructions || '—'}
                                        </td>
                                      </tr>))}
                                </tbody>
                              </table>
                            </div>}
                        </div>
                      </div>;
            })}
                </div>}
            </div> : null}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 border-t border-slate-200 flex justify-end bg-slate-50">
          <button onClick={onClose} className="py-2 px-[18px] rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>;
}