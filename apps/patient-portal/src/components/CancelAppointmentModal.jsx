import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function CancelAppointmentModal({
  isOpen,
  onClose,
  appointment,
  onCancelled,
  apiService
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Four-Hour Rule Check
  let isWithinFourHours = false;
  if (appointment) {
    const timeStr = String(appointment.appointment_time).length === 5 ? `${appointment.appointment_time}:00` : appointment.appointment_time;
    const dateStr = String(appointment.appointment_date).split('T')[0];
    const appDateTime = new Date(`${dateStr}T${timeStr}`);
    const now = new Date();
    const diffHours = (appDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    isWithinFourHours = diffHours < 4;
  }
  const handleCancel = async e => {
    e.preventDefault();
    if (isWithinFourHours) {
      setError('Appointments cannot be cancelled within 4 hours of the scheduled time. Please contact reception.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const res = await apiService.cancelAppointment(appointment.id, {
        reason
      });
      if (onCancelled) onCancelled(res.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-rose-200 bg-rose-50 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-rose-800">
              ⚠️ Cancel Appointment
            </h3>
            <p className="mt-1 text-xs text-red-700">
              Are you sure you want to cancel this appointment?
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-red-800">
            ✕
          </button>
        </div>

        <form onSubmit={handleCancel} className="p-6 flex flex-col gap-4">
          {/* Details Card */}
          <div className="bg-slate-50 p-3 rounded-lg text-xs text-slate-700">
            <div><strong>Doctor:</strong> {appointment.doctor_name || `Doctor #${appointment.doctor_id}`}</div>
            <div><strong>Scheduled For:</strong> {String(appointment.appointment_date).split('T')[0]} at {appointment.appointment_time} (Token #{appointment.token_number})</div>
          </div>

          {/* Four-Hour Rule Warning */}
          {isWithinFourHours ? <div className="bg-red-50 border border-red-400 p-3 rounded-lg text-red-800 text-xs leading-normal">
              <strong>⛔ Cancellation Locked (Four-Hour Rule)</strong>
              <div className="mt-1">
                Under hospital policy, appointments scheduled within 4 hours cannot be cancelled online. Please contact reception if you are unable to attend.
              </div>
            </div> : <div className="text-xs text-slate-500">
              Cancelling will release your reserved slot and token number.
            </div>}

          {error && <div className="bg-red-50 border border-red-300 p-2.5 rounded-md text-red-700 text-xs">
              ⚠️ {error}
            </div>}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Reason for Cancellation
            </label>
            <textarea rows={3} disabled={isWithinFourHours} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Feeling better, unable to travel..." className="py-2.5 px-3 rounded-md border border-slate-300 text-sm font-sans resize-none" />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Keep Appointment
            </LightButton>
            <LightButton variant="danger" type="submit" disabled={isWithinFourHours || submitting}>
              {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}