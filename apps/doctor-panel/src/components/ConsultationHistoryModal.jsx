import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
import DoctorLabReportModal from './DoctorLabReportModal.jsx';
export default function ConsultationHistoryModal({
  isOpen,
  onClose,
  appointment,
  consultationApi
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [currentConsultation, setCurrentConsultation] = useState(null);
  const [activeView, setActiveView] = useState('current'); // 'current' | 'history'
  const [reportModalId, setReportModalId] = useState(null);
  useEffect(() => {
    if (isOpen && appointment) {
      loadData();
    } else {
      setCurrentConsultation(null);
      setHistoryData([]);
      setError(null);
    }
  }, [isOpen, appointment]);
  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load current appointment consultation
      const res = await consultationApi.getAppointmentConsultation(appointment.id);
      setCurrentConsultation(res.data?.consultation || null);

      // Load patient's longitudinal consultation history
      if (appointment.patient_id) {
        const histRes = await consultationApi.getPatientHistory(appointment.patient_id);
        setHistoryData(histRes.data?.consultations || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>📜</span> Consultation Records & Prescription Details
            </h3>
            <p className="mt-[3px] text-xs text-slate-500">
              Patient: <strong>{appointment.patient_name}</strong> • UHID: <span className="font-mono text-primary">{appointment.uhid}</span>
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* View Toggle Tabs */}
        <div className="flex border-b border-slate-200 py-0 px-6 bg-white">
          <button onClick={() => setActiveView('current')} className={"py-3 px-4 border-0 bg-transparent text-xs cursor-pointer" + " " + (activeView === 'current' ? "border-b border-primary" : "border-b border-[transparent]") + " " + (activeView === 'current' ? "text-primary" : "text-slate-500") + " " + (activeView === 'current' ? "font-bold" : "font-medium")}>
            Current Consultation (Token #{appointment.token_number})
          </button>
          <button onClick={() => setActiveView('history')} className={"py-3 px-4 border-0 bg-transparent text-xs cursor-pointer" + " " + (activeView === 'history' ? "border-b border-primary" : "border-b border-[transparent]") + " " + (activeView === 'history' ? "text-primary" : "text-slate-500") + " " + (activeView === 'history' ? "font-bold" : "font-medium")}>
            Longitudinal Consultation History ({historyData.length})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {loading && <div className="text-center p-10 text-slate-500">
              Loading consultation records...
            </div>}

          {error && <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg p-3 text-xs">
              ⚠️ {error}
            </div>}

          {!loading && activeView === 'current' && <>
              {!currentConsultation ? <div className="text-center p-10 bg-slate-50 rounded-lg border border-dashed border-slate-300 text-slate-500">
                  No consultation has been submitted yet for this appointment.
                </div> : <div className="flex flex-col gap-[18px]">
                  {/* Vitals Summary Card */}
                  <div className="bg-sky-50 border border-sky-200 rounded-xl py-4 px-5">
                    <span className="text-[11px] text-primary-700 font-bold uppercase">Clinical Vitals</span>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3.5 mt-2.5">
                      <div>
                        <span className="text-xs text-slate-500">Blood Pressure</span>
                        <div className="text-base font-bold text-slate-900">{currentConsultation.blood_pressure}</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500">Temperature</span>
                        <div className="text-base font-bold text-slate-900">{currentConsultation.temperature_f}°F</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500">SpO2</span>
                        <div className="text-base font-bold text-slate-900">{currentConsultation.spo2_percentage}%</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500">Heart Rate</span>
                        <div className="text-base font-bold text-slate-900">{currentConsultation.heart_rate} bpm</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500">Patient Condition</span>
                        <div className="text-sm font-bold text-primary">{currentConsultation.patient_condition}</div>
                      </div>
                    </div>
                  </div>

                  {/* Clinical Description & Findings */}
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs font-bold text-slate-500 uppercase mb-1.5">
                      Clinical Findings & Description
                    </div>
                    <div className="text-sm text-slate-800 whitespace-pre-wrap">
                      {currentConsultation.clinical_description}
                    </div>
                    {currentConsultation.notes && <div className="mt-2.5 pt-2.5 border-t border-slate-100 text-xs text-slate-600">
                        <strong>Doctor Notes / Advice:</strong> {currentConsultation.notes}
                      </div>}
                  </div>

                  {/* Prescribed Medicines */}
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs font-bold text-slate-500 uppercase mb-2.5">
                      💊 Prescribed Medications
                    </div>
                    {!currentConsultation.prescriptions || currentConsultation.prescriptions.length === 0 ? <span className="text-slate-400 text-xs">No medications prescribed.</span> : currentConsultation.prescriptions.map(rx => <div key={rx.id} className="flex flex-col gap-2">
                          {rx.items?.map(item => <div key={item.id} className="flex justify-self-stretch justify-between items-center py-2.5 px-3.5 bg-slate-50 rounded-md border border-slate-200 text-xs">
                              <div>
                                <strong className="text-slate-900">{item.brand_name}</strong>
                                <span className="text-slate-500 ml-1.5">({item.generic_name} • {item.strength})</span>
                                <div className="text-xs text-primary mt-0.5">
                                  Instructions: {item.frequency} • {item.duration_days} days • {item.meal_timing === 'BEFORE_MEAL' ? 'Before Meal' : 'After Meal'}
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-900">Qty: {item.total_quantity}</span>
                                <div className="text-[11px] text-slate-500">{item.dosage}</div>
                              </div>
                            </div>)}
                        </div>)}
                  </div>

                  {/* Ordered Investigations & Laboratory Reports */}
                  {currentConsultation.investigations && currentConsultation.investigations.length > 0 && <div className="border border-sky-200 bg-sky-50 rounded-lg p-4">
                      <div className="text-xs font-bold text-primary-700 uppercase mb-2.5 flex items-center gap-1.5">
                        <span>🔬</span> Ordered Laboratory Tests ({currentConsultation.investigations.length})
                      </div>
                      <div className="flex flex-col gap-2">
                        {currentConsultation.investigations.map(inv => <div key={inv.id} className="bg-white border border-slate-200 rounded-md py-2.5 px-3.5 flex justify-between items-center flex-wrap gap-2">
                            <div>
                              <div className="font-bold text-slate-900 text-xs">
                                {inv.test_name} ({inv.test_code})
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                Category: {inv.category} • Sample: {inv.sample_type} • Fee: ₹{inv.amount_charged}
                              </div>
                              {inv.conclusion && <div className="text-xs text-emerald-700 mt-1">
                                  <strong>Finding:</strong> {inv.conclusion}
                                </div>}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className={"text-[11px] font-bold py-0.5 px-2 rounded-xl" + " " + (inv.test_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (inv.test_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                                {inv.test_status}
                              </span>

                              {inv.report_id && <LightButton variant="primary" size="small" onClick={() => setReportModalId(inv.report_id)}>
                                  📄 View Report
                                </LightButton>}
                            </div>
                          </div>)}
                      </div>
                    </div>}

                  {/* Follow-up Details */}
                  {currentConsultation.followUp && <div className="border border-emerald-200 bg-emerald-50 rounded-lg py-3.5 px-[18px] text-xs text-emerald-800">
                      <div className="font-bold mb-1">
                        📅 Scheduled Follow-Up Consultation
                      </div>
                      <div>
                        Date: <strong>{String(currentConsultation.followUp.scheduled_date || currentConsultation.followUp.follow_up_date).split('T')[0]}</strong>
                        {currentConsultation.followUp.scheduled_time && ` at ${currentConsultation.followUp.scheduled_time}`}
                        {currentConsultation.followUp.scheduled_token && ` (Token #${currentConsultation.followUp.scheduled_token})`}
                      </div>
                      {currentConsultation.followUp.notes && <div className="mt-1 text-xs">
                          Reason: {currentConsultation.followUp.notes}
                        </div>}
                    </div>}
                </div>}
            </>}

          {!loading && activeView === 'history' && <div className="flex flex-col gap-3.5">
              {historyData.length === 0 ? <div className="text-center p-10 bg-slate-50 rounded-lg text-slate-500">
                  No previous consultation history found for this patient.
                </div> : historyData.map(c => <div key={c.id} className="border border-slate-200 rounded-lg p-4 bg-white flex flex-col gap-2.5">
                    <div className="flex justify-between items-center">
                      <div>
                        <strong className="text-sm text-slate-900">
                          {String(c.visit_date_time).split('T')[0]}
                        </strong>
                        <span className="text-xs text-slate-500 ml-2">
                          by {c.doctor_name} ({c.doctor_specialization || c.department_name})
                        </span>
                      </div>
                      <span className="text-[11px] font-bold py-[3px] px-2 rounded-xl bg-sky-100 text-primary-700">
                        {c.patient_condition}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 flex gap-4 bg-slate-50 py-2 px-3 rounded-md">
                      <span>BP: <strong>{c.blood_pressure}</strong></span>
                      <span>Temp: <strong>{c.temperature_f}°F</strong></span>
                      <span>SpO2: <strong>{c.spo2_percentage}%</strong></span>
                      <span>Pulse: <strong>{c.heart_rate} bpm</strong></span>
                    </div>

                    <div className="text-xs text-slate-700">
                      <strong>Diagnosis:</strong> {c.clinical_description}
                    </div>

                    {c.investigations && c.investigations.length > 0 && <div className="mt-1 pt-2 border-t border-dashed border-slate-200">
                        <span className="text-xs font-bold text-primary-700">🔬 Tests Ordered:</span>
                        <div className="flex gap-2 flex-wrap mt-1.5">
                          {c.investigations.map(inv => <div key={inv.id} className="inline-flex items-center gap-1.5 py-[3px] px-2 bg-sky-50 border border-sky-200 rounded text-[11px]">
                              <span className="font-semibold text-primary-700">{inv.test_name}</span>
                              <span className={inv.test_status === 'COMPLETED' ? "text-green-800" : "text-amber-800"}>({inv.test_status})</span>
                              {inv.report_id && <button type="button" onClick={() => setReportModalId(inv.report_id)} className="border-0 bg-primary text-white rounded-sm py-[1px] px-1.5 text-[10px] cursor-pointer">
                                  View
                                </button>}
                            </div>)}
                        </div>
                      </div>}

                    {c.followUp && <div className="text-xs text-emerald-600">
                        📅 Follow-up scheduled for: {String(c.followUp.follow_up_date).split('T')[0]}
                      </div>}
                  </div>)}
            </div>}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 bg-slate-50 border-t border-slate-200 flex justify-end">
          <LightButton variant="secondary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>

      {/* Lab Report Viewer Modal */}
      <DoctorLabReportModal isOpen={!!reportModalId} onClose={() => setReportModalId(null)} reportId={reportModalId} consultationApi={consultationApi} />
    </div>;
}