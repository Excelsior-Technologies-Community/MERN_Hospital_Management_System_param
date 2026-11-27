import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function RejectAppointmentModal({
  isOpen,
  onClose,
  appointment,
  onRejected,
  apiService
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const handleReject = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      const res = await apiService.rejectAppointment(appointment.id, reason);
      if (onRejected) onRejected(res.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden">
        <div className="py-5 px-6 border-b border-slate-200 bg-red-50 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-red-800">
              ❌ Decline Appointment Request
            </h3>
            <p className="mt-1 text-xs text-red-700">
              Decline consultation request for {appointment.patient_name} (Token #{appointment.token_number})
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-red-800">
            ✕
          </button>
        </div>

        <form onSubmit={handleReject} className="p-6 flex flex-col gap-4">
          <div className="bg-slate-50 p-3 rounded-lg text-xs text-slate-700">
            <div><strong>Patient:</strong> {appointment.patient_name} (UHID: {appointment.uhid})</div>
            <div><strong>Date & Time:</strong> {String(appointment.appointment_date).split('T')[0]} at {appointment.appointment_time}</div>
          </div>

          {error && <div className="bg-red-50 border border-red-300 p-2.5 rounded-md text-red-700 text-xs">
              ⚠️ {error}
            </div>}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Reason for Declining (Sent to Patient)
            </label>
            <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Schedule emergency, surgical operation overlap..." className="py-2.5 px-3 rounded-md border border-slate-300 text-sm font-sans resize-none" />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Cancel
            </LightButton>
            <LightButton variant="danger" type="submit" disabled={submitting}>
              {submitting ? 'Declining...' : 'Confirm Decline'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}