import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function RescheduleAppointmentModal({
  isOpen,
  onClose,
  appointment,
  onRescheduled,
  apiService
}) {
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsMessage, setSlotsMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const todayStr = new Date().toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxDateStr = maxDate.toISOString().split('T')[0];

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
  useEffect(() => {
    if (isOpen) {
      setSelectedDate('');
      setSelectedSlot('');
      setReason('');
      setAvailableSlots([]);
      setError(null);
    }
  }, [isOpen]);
  useEffect(() => {
    if (appointment?.doctor_id && selectedDate) {
      loadSlots(appointment.doctor_id, selectedDate);
    } else {
      setAvailableSlots([]);
      setSelectedSlot('');
    }
  }, [appointment, selectedDate]);
  const loadSlots = async (docId, date) => {
    try {
      setSlotsLoading(true);
      setSlotsMessage('');
      setSelectedSlot('');
      const res = await apiService.getDoctorSlots(docId, date);
      setAvailableSlots(res.data.slots || []);
      if (!res.data.isWorkingDay) {
        setSlotsMessage(res.data.message || 'Doctor is not available on this day');
      } else if (res.data.availableSlots === 0) {
        setSlotsMessage('No available slots for this date. Please choose another date.');
      }
    } catch (err) {
      setSlotsMessage(err.message);
      setAvailableSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };
  const handleSubmit = async e => {
    e.preventDefault();
    if (isWithinFourHours) {
      setError('Appointments cannot be rescheduled within 4 hours of the scheduled time. Please contact reception.');
      return;
    }
    if (!selectedDate || !selectedSlot) {
      setError('Please select both a new date and a new time slot');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const res = await apiService.rescheduleAppointment(appointment.id, {
        newDate: selectedDate,
        newTime: selectedSlot,
        reason
      });
      if (onRescheduled) onRescheduled(res.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🔄 Reschedule Appointment
            </h3>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Current: {String(appointment.appointment_date).split('T')[0]} at {appointment.appointment_time} (Token #{appointment.token_number})
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-[18px]">
          {/* Four Hour Rule Warning */}
          {isWithinFourHours ? <div className="bg-red-50 border border-red-400 p-3.5 rounded-lg text-red-800 text-xs leading-relaxed">
              <strong>⛔ Rescheduling Restricted (Four-Hour Rule)</strong>
              <div className="mt-1">
                This appointment is scheduled within 4 hours. Under hospital policy, online patient rescheduling is locked. Please contact hospital reception directly for assistance.
              </div>
            </div> : <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg text-xs text-accent">
              ℹ️ Rescheduling is permitted at least 4 hours before your appointment. Your current slot will be freed upon confirmation.
            </div>}

          {error && <div className="bg-red-50 border border-red-300 p-3 rounded-lg text-red-700 text-sm">
              ⚠️ {error}
            </div>}

          {/* New Date Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Select New Date <span className="text-red-500">*</span>
            </label>
            <input type="date" disabled={isWithinFourHours} min={todayStr} max={maxDateStr} value={selectedDate} onChange={e => setSelectedDate(e.target.value)} required className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
          </div>

          {/* Available Slots */}
          {selectedDate && <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700">
                  Select New Time Slot <span className="text-red-500">*</span>
                </label>
                {slotsLoading && <span className="text-xs text-primary">Checking slots...</span>}
              </div>

              {slotsMessage && <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-md text-xs text-slate-500">
                  ℹ️ {slotsMessage}
                </div>}

              {availableSlots.length > 0 && <div className="grid grid-cols-[repeat(auto-fill,minmax(95px,1fr))] gap-2 max-h-35 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                  {availableSlots.map(s => {
              const isSelected = selectedSlot === s.time;
              return <button type="button" key={s.time} disabled={!s.isAvailable || isWithinFourHours} onClick={() => setSelectedSlot(s.time)} className={"py-2 px-1 rounded-md text-xs text-center" + " " + (isSelected ? "border-2 border-primary" : s.isAvailable ? "border border-slate-300" : "border border-slate-200") + " " + (isSelected ? "bg-sky-100" : s.isAvailable ? "bg-white" : "bg-slate-100") + " " + (isSelected ? "text-primary-700" : s.isAvailable ? "text-slate-900" : "text-slate-400") + " " + (isSelected ? "font-bold" : "font-medium") + " " + (s.isAvailable && !isWithinFourHours ? "cursor-pointer" : "cursor-not-allowed")}>
                        {s.label}
                      </button>;
            })}
                </div>}
            </div>}

          {/* Reason */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Reason for Rescheduling
            </label>
            <input type="text" disabled={isWithinFourHours} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Schedule conflict, personal emergency..." className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Close
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={isWithinFourHours || submitting || !selectedDate || !selectedSlot}>
              {submitting ? 'Rescheduling...' : 'Save New Appointment'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}