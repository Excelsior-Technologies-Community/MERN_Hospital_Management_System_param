import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
import ViewPatientLabReportModal from './ViewPatientLabReportModal.jsx';
export default function ViewAppointmentModal({
  isOpen,
  onClose,
  appointmentId,
  apiService,
  laboratoryApi
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedReportId, setSelectedReportId] = useState(null);
  useEffect(() => {
    if (isOpen && appointmentId) {
      loadDetails(appointmentId);
    } else {
      setDetails(null);
      setError(null);
    }
  }, [isOpen, appointmentId]);
  const loadDetails = async id => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getAppointmentById(id);
      setDetails(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  const getStatusBadgeVariant = status => {
    switch (status) {
      case 'CONFIRMED':
        return 'success';
      case 'IN_WAITING':
      case 'IN_PROGRESS':
        return 'info';
      case 'COMPLETED':
        return 'active';
      case 'CANCELLED':
      case 'REJECTED':
        return 'danger';
      case 'PENDING':
      default:
        return 'warning';
    }
  };
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              📋 Appointment Details
            </h3>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Reference ID #{appointmentId}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {loading && <div className="text-center p-[30px] text-slate-500">
              Loading appointment details...
            </div>}

          {error && <div className="bg-red-50 border border-red-300 p-3 rounded-lg text-red-700 text-sm">
              ⚠️ {error}
            </div>}

          {details && <>
              {/* Token & Status Header Box */}
              <div className="flex justify-between items-center bg-sky-50 border border-sky-200 rounded-xl py-4 px-5">
                <div>
                  <span className="text-xs text-primary-700 uppercase font-bold">
                    OPD Token Number
                  </span>
                  <div className="text-3xl font-extrabold text-primary">
                    #{details.token_number}
                  </div>
                  <div className="text-xs text-slate-700">
                    {String(details.appointment_date).split('T')[0]} at {details.appointment_time}
                  </div>
                </div>
                <div className="text-right">
                  <StatusBadge status={getStatusBadgeVariant(details.status)} label={details.status} />
                  <div className="mt-2 text-xs text-slate-500">
                    Type: <strong>{details.appointment_type}</strong>
                  </div>
                </div>
              </div>

              {/* Doctor & Department */}
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col gap-2">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  Consultation Details
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {details.doctor_name}
                </div>
                <div className="text-xs text-slate-600">
                  <strong>Specialization:</strong> {details.doctor_specialization} ({details.doctor_qualification})
                </div>
                <div className="text-xs text-slate-600">
                  <strong>Department:</strong> {details.department_name}
                </div>
                {details.reason_for_visit && <div className="text-xs text-slate-600 mt-1">
                    <strong>Reason for visit:</strong> {details.reason_for_visit}
                  </div>}
              </div>

              {/* Consultation Fee & Billing */}
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col gap-2">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  Consultation Fee & Payment
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-700">Fee Amount:</span>
                  <span className="text-base font-bold text-slate-900">₹{details.consultation_fee}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-700">Bill Number:</span>
                  <span className="text-xs font-mono font-semibold text-primary">
                    {details.bill_number || '---'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-700">Payment Status:</span>
                  <span className={"py-0.5 px-2 rounded-xl text-xs font-bold" + " " + (details.payment_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (details.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                    {details.payment_status || 'PENDING'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-700">Payment Method:</span>
                  <span className="text-xs font-semibold text-slate-600">
                    {details.payment_method || 'CASH'}
                  </span>
                </div>
              </div>

              {/* Clinical Consultation & Vitals (if consultation completed) */}
              {details.consultation && <div className="border border-sky-200 bg-sky-50 rounded-xl p-4 flex flex-col gap-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-primary-700 uppercase">
                      🩺 Clinical Consultation & Vitals
                    </span>
                    <span className="text-[11px] font-bold py-0.5 px-2 rounded-xl bg-sky-100 text-primary-700">
                      Condition: {details.consultation.patient_condition}
                    </span>
                  </div>

                  <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2.5 bg-white p-2.5 rounded-md border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500 block">BP</span>
                      <strong>{details.consultation.blood_pressure}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Temperature</span>
                      <strong>{details.consultation.temperature_f}°F</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">SpO2</span>
                      <strong>{details.consultation.spo2_percentage}%</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Heart Rate</span>
                      <strong>{details.consultation.heart_rate} bpm</strong>
                    </div>
                  </div>

                  <div className="text-xs text-slate-800">
                    <strong>Doctor's Observations:</strong>
                    <div className="mt-[3px] text-slate-700">{details.consultation.clinical_description}</div>
                  </div>

                  {details.consultation.notes && <div className="text-xs text-slate-600 pt-1.5 border-t border-sky-100">
                      <strong>General Advice:</strong> {details.consultation.notes}
                    </div>}
                </div>}

              {/* Prescriptions & Instructions */}
              {details.consultation?.prescriptions && details.consultation.prescriptions.length > 0 && <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-2.5">
                  <div className="text-xs font-bold text-slate-500 uppercase">
                    💊 Prescribed Medicines & Instructions
                  </div>
                  {details.consultation.prescriptions.map(rx => <div key={rx.id} className="flex flex-col gap-2">
                      {rx.items?.map(item => <div key={item.id} className="py-2.5 px-3 bg-slate-50 rounded-md border border-slate-200 text-xs">
                          <div className="flex justify-between items-center">
                            <strong className="text-slate-900">{item.brand_name}</strong>
                            <span className="text-xs font-bold text-primary">
                              Qty: {item.total_quantity}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {item.generic_name} ({item.strength}) • Form: {item.dosage_form}
                          </div>
                          <div className="text-xs text-emerald-600 mt-1 font-semibold">
                            Directions: {item.frequency} • {item.duration_days} days • {item.meal_timing === 'BEFORE_MEAL' ? 'Before Meal' : 'After Meal'}
                          </div>
                          {item.instructions && <div className="text-[11px] text-slate-500 mt-0.5">
                              Note: {item.instructions}
                            </div>}
                        </div>)}
                    </div>)}
                </div>}

              {/* Prescribed Investigations & Laboratory Tests */}
              {details.investigations && details.investigations.length > 0 && <div className="border border-sky-200 bg-sky-50 rounded-lg p-4 flex flex-col gap-2.5">
                  <div className="text-xs font-bold text-primary-700 uppercase flex items-center gap-1.5">
                    <span>🔬</span> Prescribed Investigations & Lab Tests ({details.investigations.length})
                  </div>
                  <div className="flex flex-col gap-2">
                    {details.investigations.map(inv => <div key={inv.id} className="bg-white border border-slate-200 rounded-md py-2.5 px-3 flex justify-between items-center flex-wrap gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-xs">
                            {inv.test_name} ({inv.test_code})
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Category: {inv.category} • Sample: {inv.sample_type || 'General'} • Fee: ₹{inv.amount_charged}
                          </div>
                          <div className="flex gap-2 items-center mt-1">
                            <span className={"text-[11px] font-bold py-[1px] px-1.5 rounded-xl" + " " + (inv.payment_status === 'PAID' ? "bg-green-100" : "bg-amber-100") + " " + (inv.payment_status === 'PAID' ? "text-green-800" : "text-amber-800")}>
                              Payment: {inv.payment_status}
                            </span>
                            <span className={"text-[11px] font-bold py-[1px] px-1.5 rounded-xl" + " " + (inv.test_status === 'COMPLETED' ? "bg-green-100" : "bg-indigo-100") + " " + (inv.test_status === 'COMPLETED' ? "text-green-800" : "text-indigo-800")}>
                              Status: {inv.test_status}
                            </span>
                          </div>
                        </div>

                        {inv.test_status === 'COMPLETED' && inv.report_id && <LightButton variant="primary" size="small" onClick={() => setSelectedReportId(inv.report_id)}>
                            📄 View Report
                          </LightButton>}
                      </div>)}
                  </div>
                </div>}

              {/* Follow-up Appointment details if scheduled */}
              {details.consultation?.followUp && <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3.5 text-xs text-emerald-800">
                  <div className="font-bold mb-1">
                    📅 Follow-Up Consultation Scheduled
                  </div>
                  <div>
                    Date: <strong>{String(details.consultation.followUp.scheduled_date || details.consultation.followUp.follow_up_date).split('T')[0]}</strong>
                    {details.consultation.followUp.scheduled_time && ` at ${details.consultation.followUp.scheduled_time}`}
                    {details.consultation.followUp.scheduled_token && ` (Token #${details.consultation.followUp.scheduled_token})`}
                  </div>
                  <div className="mt-0.5 text-xs">
                    Status: <strong>Confirmed</strong> • You can reschedule or cancel this follow-up if needed up to 4 hours in advance.
                  </div>
                  {details.consultation.followUp.notes && <div className="mt-1 text-xs">
                      Instructions: {details.consultation.followUp.notes}
                    </div>}
                </div>}

              {/* Cancellation info if cancelled */}
              {details.status === 'CANCELLED' && <div className="bg-red-50 p-3.5 rounded-lg border border-red-300 text-xs text-red-800">
                  <div><strong>Cancelled At:</strong> {details.cancelled_at || '---'}</div>
                  <div><strong>Reason:</strong> {details.cancellation_reason || 'N/A'}</div>
                </div>}

              {/* Reschedule History */}
              {details.rescheduleHistory && details.rescheduleHistory.length > 0 && <div className="flex flex-col gap-2">
                  <div className="text-xs font-bold text-slate-700">
                    🔄 Reschedule History ({details.rescheduleHistory.length})
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {details.rescheduleHistory.map(item => <div key={item.id} className="bg-slate-100 py-2.5 px-3 rounded-md text-xs text-slate-700">
                        <div>
                          From <strong>{String(item.previous_date).split('T')[0]} {item.previous_time}</strong> to{' '}
                          <strong>{String(item.new_date).split('T')[0]} {item.new_time}</strong>
                        </div>
                        {item.reason && <div className="text-slate-500 mt-0.5">Reason: {item.reason}</div>}
                        <div className="text-slate-400 text-[11px] mt-0.5">
                          On {new Date(item.rescheduled_at).toLocaleString()}
                        </div>
                      </div>)}
                  </div>
                </div>}
            </>}

          <div className="flex justify-end pt-4 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose}>
              Close
            </LightButton>
          </div>
        </div>
      </div>

      {/* Lab Report Viewer Modal */}
      <ViewPatientLabReportModal isOpen={!!selectedReportId} onClose={() => setSelectedReportId(null)} reportId={selectedReportId} laboratoryApi={laboratoryApi} />
    </div>;
}