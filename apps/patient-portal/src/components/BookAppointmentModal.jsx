import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function BookAppointmentModal({
  isOpen,
  onClose,
  onBooked,
  apiService
}) {
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [metaError, setMetaError] = useState(null);

  // Form selections
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [appointmentType, setAppointmentType] = useState('FIRST_VISIT');
  const [reasonForVisit, setReasonForVisit] = useState('');

  // Slots state
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsMessage, setSlotsMessage] = useState('');

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Date boundaries: today to today + 90 days
  const todayStr = new Date().toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxDateStr = maxDate.toISOString().split('T')[0];
  useEffect(() => {
    if (isOpen) {
      loadMeta();
      // Reset form
      setSelectedDeptId('');
      setSelectedDocId('');
      setSelectedDate('');
      setSelectedSlot('');
      setAppointmentType('FIRST_VISIT');
      setReasonForVisit('');
      setAvailableSlots([]);
      setSubmitError(null);
    }
  }, [isOpen]);
  const loadMeta = async () => {
    try {
      setLoadingMeta(true);
      setMetaError(null);
      const res = await apiService.getMeta();
      setDepartments(res.data.departments || []);
      setDoctors(res.data.doctors || []);
    } catch (err) {
      setMetaError(err.message);
    } finally {
      setLoadingMeta(false);
    }
  };

  // Filter doctors by selected department
  const filteredDoctors = selectedDeptId ? doctors.filter(d => String(d.hospital_department_id) === String(selectedDeptId)) : doctors;
  const currentDoctor = doctors.find(d => String(d.id) === String(selectedDocId));

  // Load slots when doctor and date change
  useEffect(() => {
    if (selectedDocId && selectedDate) {
      loadSlots(selectedDocId, selectedDate);
    } else {
      setAvailableSlots([]);
      setSelectedSlot('');
    }
  }, [selectedDocId, selectedDate]);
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
    if (!selectedDocId) {
      setSubmitError('Please select a doctor');
      return;
    }
    if (!selectedDate) {
      setSubmitError('Please select an appointment date');
      return;
    }
    if (!selectedSlot) {
      setSubmitError('Please select an available time slot');
      return;
    }
    try {
      setSubmitting(true);
      setSubmitError(null);
      const payload = {
        doctorId: parseInt(selectedDocId, 10),
        departmentId: currentDoctor ? currentDoctor.hospital_department_id : parseInt(selectedDeptId, 10),
        appointmentDate: selectedDate,
        appointmentTime: selectedSlot,
        appointmentType,
        reasonForVisit
      };
      const res = await apiService.bookAppointment(payload);
      if (onBooked) onBooked(res.data);
      onClose();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🗓️ Book an Appointment
            </h3>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Select department, doctor, and an available consultation time slot
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-5">
          {metaError && <div className="bg-red-50 border border-red-300 p-3 rounded-lg text-red-700 text-sm">
              ⚠️ {metaError}
            </div>}

          {submitError && <div className="bg-red-50 border border-red-300 p-3 rounded-lg text-red-700 text-sm">
              ⚠️ {submitError}
            </div>}

          {/* Department Selection */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Department
            </label>
            <select value={selectedDeptId} onChange={e => {
            setSelectedDeptId(e.target.value);
            setSelectedDocId('');
          }} className="py-2.5 px-3 rounded-md border border-slate-300 text-sm bg-white">
              <option value="">All Active Departments</option>
              {departments.map(d => <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>)}
            </select>
          </div>

          {/* Doctor Selection */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Consulting Doctor <span className="text-red-500">*</span>
            </label>
            <select value={selectedDocId} onChange={e => setSelectedDocId(e.target.value)} required className="py-2.5 px-3 rounded-md border border-slate-300 text-sm bg-white">
              <option value="">-- Choose Doctor --</option>
              {filteredDoctors.map(doc => <option key={doc.id} value={doc.id}>
                  {doc.full_name} — {doc.specialization} (Fee: ₹{doc.consultation_fee})
                </option>)}
            </select>
            {currentDoctor && <div className="text-xs text-primary-700 bg-sky-100 py-1.5 px-2.5 rounded mt-1">
                💡 <strong>{currentDoctor.specialization}</strong> • Qualification: {currentDoctor.qualification} • Consultation Fee: <strong>₹{currentDoctor.consultation_fee}</strong>
              </div>}
          </div>

          {/* Date Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Appointment Date <span className="text-red-500">*</span>
            </label>
            <input type="date" min={todayStr} max={maxDateStr} value={selectedDate} onChange={e => setSelectedDate(e.target.value)} required className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
            <span className="text-[11px] text-slate-500">
              Advance booking allowed up to 3 months ({maxDateStr})
            </span>
          </div>

          {/* Available Slots */}
          {selectedDocId && selectedDate && <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700">
                  Available Time Slots <span className="text-red-500">*</span>
                </label>
                {slotsLoading && <span className="text-xs text-primary">Checking slots...</span>}
              </div>

              {slotsMessage && <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-md text-xs text-slate-500">
                  ℹ️ {slotsMessage}
                </div>}

              {availableSlots.length > 0 && <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                  {availableSlots.map(s => {
              const isSelected = selectedSlot === s.time;
              return <button type="button" key={s.time} disabled={!s.isAvailable} onClick={() => setSelectedSlot(s.time)} className={"py-2 px-1.5 rounded-md text-xs transition-all text-center" + " " + (isSelected ? "border-2 border-primary" : s.isAvailable ? "border border-slate-300" : "border border-slate-200") + " " + (isSelected ? "bg-sky-100" : s.isAvailable ? "bg-white" : "bg-slate-100") + " " + (isSelected ? "text-primary-700" : s.isAvailable ? "text-slate-900" : "text-slate-400") + " " + (isSelected ? "font-bold" : "font-medium") + " " + (s.isAvailable ? "cursor-pointer" : "cursor-not-allowed")}>
                        {s.label}
                      </button>;
            })}
                </div>}
            </div>}

          {/* Appointment Type */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Visit Type
            </label>
            <div className="flex gap-4">
              <label className="text-xs flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="appType" value="FIRST_VISIT" checked={appointmentType === 'FIRST_VISIT'} onChange={e => setAppointmentType(e.target.value)} />
                First Visit
              </label>
              <label className="text-xs flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="appType" value="FOLLOW_UP" checked={appointmentType === 'FOLLOW_UP'} onChange={e => setAppointmentType(e.target.value)} />
                Follow-up Consultation
              </label>
            </div>
          </div>

          {/* Reason for Visit */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Reason for Visit / Chief Symptoms
            </label>
            <textarea rows={3} value={reasonForVisit} onChange={e => setReasonForVisit(e.target.value)} placeholder="e.g. Regular health checkup, mild fever, chest pain..." className="py-2.5 px-3 rounded-md border border-slate-300 text-sm font-sans resize-y" />
          </div>

          {/* Booking Summary Box */}
          {currentDoctor && selectedDate && selectedSlot && <div className="bg-green-50 border border-green-200 p-3.5 rounded-lg text-xs text-green-800">
              <div className="font-bold mb-1">📋 Booking Summary</div>
              <div>Doctor: Dr. {currentDoctor.full_name} ({currentDoctor.specialization})</div>
              <div>Date & Time: {selectedDate} at {selectedSlot}</div>
              <div>Consultation Fee: <strong>₹{currentDoctor.consultation_fee}</strong> (Payable at clinic desk or via UPI)</div>
            </div>}

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={submitting || !selectedDocId || !selectedDate || !selectedSlot}>
              {submitting ? 'Confirming...' : 'Confirm Appointment'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}