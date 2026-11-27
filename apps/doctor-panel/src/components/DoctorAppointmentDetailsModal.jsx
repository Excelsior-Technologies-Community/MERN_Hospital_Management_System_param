import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
import DoctorLabReportModal from './DoctorLabReportModal.jsx';
export default function DoctorAppointmentDetailsModal({
  isOpen,
  onClose,
  appointmentId,
  apiService,
  consultationApi,
  onStatusUpdated,
  onOpenConsultation,
  onViewConsultation
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [reportModalId, setReportModalId] = useState(null);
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
  const handleStatusChange = async (targetStatus, reason = '') => {
    try {
      setActionLoading(true);
      setError(null);
      await apiService.updateStatus(appointmentId, targetStatus, reason);
      await loadDetails(appointmentId);
      if (onStatusUpdated) onStatusUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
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
      <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🩺 Clinical Consultation Case
            </h3>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Appointment #{appointmentId}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {loading && <div className="text-center p-[30px] text-slate-500">
              Loading patient consultation details...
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

              {/* Patient Information */}
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col gap-2">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  Patient Profile
                </div>
                <div className="text-base font-bold text-slate-900">
                  {details.patient_name}
                </div>
                <div className="text-xs text-slate-600">
                  <strong>UHID:</strong> <span className="font-mono text-primary font-semibold">{details.uhid}</span> • <strong>Gender:</strong> {details.patient_gender} • <strong>Blood Group:</strong> {details.patient_blood_group}
                </div>
                <div className="text-xs text-slate-600">
                  <strong>Contact Phone:</strong> {details.patient_phone} {details.patient_email ? `• ${details.patient_email}` : ''}
                </div>
                {details.reason_for_visit && <div className="mt-1.5 p-2.5 bg-white rounded-md border border-slate-200 text-xs text-slate-900">
                    <strong>Chief Complaint / Reason for Visit:</strong>
                    <div className="mt-1 text-slate-700">{details.reason_for_visit}</div>
                  </div>}
              </div>

              {/* Ordered Investigations & Laboratory Reports */}
              {details.investigations && details.investigations.length > 0 && <div className="border border-sky-200 bg-sky-50 rounded-lg p-4">
                  <div className="text-xs font-bold text-primary-700 mb-2.5 flex items-center gap-1.5">
                    <span>🔬</span> Ordered Investigations ({details.investigations.length})
                  </div>
                  <div className="flex flex-col gap-2">
                    {details.investigations.map(inv => <div key={inv.id} className="bg-white border border-slate-200 rounded-md py-2.5 px-3.5 flex justify-between items-center flex-wrap gap-2">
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

              {/* Clinical Workflow Actions */}
              <div className="border border-slate-300 p-4 rounded-lg bg-white">
                <div className="text-xs font-bold text-slate-900 mb-2.5">
                  ⚡ Clinical Status Workflow Actions
                </div>

                <div className="flex gap-2.5 flex-wrap">
                  {details.status === 'CONFIRMED' && <LightButton variant="primary" disabled={actionLoading} onClick={() => handleStatusChange('IN_WAITING')}>
                      🚶‍♂️ Mark In Waiting Room
                    </LightButton>}

                  {details.status === 'IN_WAITING' && <LightButton variant="primary" disabled={actionLoading} onClick={() => handleStatusChange('IN_PROGRESS')}>
                      🩺 Call Patient & Start Consultation
                    </LightButton>}

                  {details.status === 'IN_PROGRESS' && <>
                      <LightButton variant="primary" disabled={actionLoading} onClick={() => {
                  onClose();
                  if (onOpenConsultation) onOpenConsultation(details);
                }}>
                        🩺 Open Consultation Form & Complete
                      </LightButton>
                      <LightButton variant="secondary" disabled={actionLoading} onClick={() => handleStatusChange('ADMITTED')}>
                        🏥 Recommend Inpatient Admission
                      </LightButton>
                    </>}

                  {details.status === 'COMPLETED' && <>
                      <LightButton variant="primary" disabled={actionLoading} onClick={() => {
                  onClose();
                  if (onViewConsultation) onViewConsultation(details);
                }}>
                        📜 View Consultation & Prescription
                      </LightButton>
                      <LightButton variant="secondary" disabled={actionLoading} onClick={() => handleStatusChange('ADMITTED')}>
                        🏥 Refer for Inpatient Admission
                      </LightButton>
                    </>}

                  {['PENDING', 'CONFIRMED', 'IN_WAITING'].includes(details.status) && <LightButton variant="danger" disabled={actionLoading} onClick={() => handleStatusChange('CANCELLED', 'Doctor consultation cancelled')}>
                      Cancel Appointment
                    </LightButton>}
                </div>
              </div>
            </>}

          <div className="flex justify-end pt-4 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose}>
              Close
            </LightButton>
          </div>
        </div>
      </div>

      {/* Lab Report Viewer Modal */}
      <DoctorLabReportModal isOpen={!!reportModalId} onClose={() => setReportModalId(null)} reportId={reportModalId} consultationApi={consultationApi || apiService} />
    </div>;
}