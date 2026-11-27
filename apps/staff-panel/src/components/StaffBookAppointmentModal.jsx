import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function StaffBookAppointmentModal({
  isOpen,
  onClose,
  onBooked,
  apiService
}) {
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);

  // Patient search
  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // Form selections
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [appointmentType, setAppointmentType] = useState('FIRST_VISIT');
  const [reasonForVisit, setReasonForVisit] = useState('');

  // Payment collection at reception
  const [isPaid, setIsPaid] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('CASH');

  // Slots state
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsMessage, setSlotsMessage] = useState('');

  // Submit
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const todayStr = new Date().toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxDateStr = maxDate.toISOString().split('T')[0];
  useEffect(() => {
    if (isOpen) {
      loadMeta();
      setSelectedPatient(null);
      setPatientSearch('');
      setPatientResults([]);
      setSelectedDeptId('');
      setSelectedDocId('');
      setSelectedDate(todayStr);
      setSelectedSlot('');
      setReasonForVisit('');
      setIsPaid(true);
      setPaymentMethod('CASH');
      setError(null);
    }
  }, [isOpen]);
  const loadMeta = async () => {
    try {
      const res = await apiService.getMeta();
      setDepartments(res.data.departments || []);
      setDoctors(res.data.doctors || []);
    } catch (err) {
      setError(err.message);
    }
  };
  const handlePatientSearch = async val => {
    setPatientSearch(val);
    if (!val || val.length < 2) {
      setPatientResults([]);
      return;
    }
    try {
      setSearchingPatients(true);
      const res = await apiService.getPatients(val);
      setPatientResults(res.data.patients || []);
    } catch (err) {
      console.error(err);
    } finally {
      setSearchingPatients(false);
    }
  };
  const filteredDoctors = selectedDeptId ? doctors.filter(d => String(d.hospital_department_id) === String(selectedDeptId)) : doctors;
  const currentDoctor = doctors.find(d => String(d.id) === String(selectedDocId));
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
        setSlotsMessage(res.data.message || 'Doctor has no scheduled hours on this day');
      } else if (res.data.availableSlots === 0) {
        setSlotsMessage('No available slots for this date');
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
    if (!selectedPatient) {
      setError('Please select a registered patient');
      return;
    }
    if (!selectedDocId) {
      setError('Please select a doctor');
      return;
    }
    if (!selectedDate || !selectedSlot) {
      setError('Please select an appointment date and available slot');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const payload = {
        patientId: selectedPatient.id,
        doctorId: parseInt(selectedDocId, 10),
        departmentId: currentDoctor ? currentDoctor.hospital_department_id : parseInt(selectedDeptId, 10),
        appointmentDate: selectedDate,
        appointmentTime: selectedSlot,
        appointmentType,
        reasonForVisit,
        isPaid,
        paymentMethod
      };
      const res = await apiService.bookAppointment(payload);
      if (onBooked) onBooked(res.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🏥 Walk-in Reception Appointment Desk
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Book an outpatient appointment, allocate token, and collect consultation fee
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-[18px]">
          {error && <div className="bg-red-50 border border-red-300 p-3 rounded-lg text-red-700 text-sm">
              ⚠️ {error}
            </div>}

          {/* 1. Patient Selection */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Select Patient (Search by UHID or Name) <span className="text-red-500">*</span>
            </label>
            {selectedPatient ? <div className="flex justify-between items-center bg-blue-50 border border-blue-200 py-2.5 px-3.5 rounded-md">
                <div>
                  <span className="font-bold text-accent">{selectedPatient.full_name || `${selectedPatient.first_name} ${selectedPatient.last_name}`}</span>{' '}
                  <span className="font-mono text-blue-600 text-xs">({selectedPatient.uhid})</span>
                  <div className="text-xs text-slate-600">Phone: {selectedPatient.phone} • Blood: {selectedPatient.blood_group}</div>
                </div>
                <button type="button" onClick={() => setSelectedPatient(null)} className="bg-transparent border border-blue-300 rounded text-blue-700 py-1 px-2 text-xs cursor-pointer">
                  Change Patient
                </button>
              </div> : <div className="relative">
                <input type="text" placeholder="Type patient name, phone, or UHID..." value={patientSearch} onChange={e => handlePatientSearch(e.target.value)} className="w-full py-2.5 px-3 rounded-md border border-slate-300 text-sm box-border" />
                {searchingPatients && <span className="text-[11px] text-primary">Searching...</span>}
                {patientResults.length > 0 && <div className="absolute top-full left-0 right-0 bg-white border border-slate-300 rounded-md shadow-md z-10 max-h-45 overflow-y-auto">
                    {patientResults.map(p => <div key={p.id} onClick={() => {
                setSelectedPatient(p);
                setPatientResults([]);
              }} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="py-2 px-3 border-b border-slate-100 cursor-pointer flex justify-between text-xs">
                        <div>
                          <strong>{p.full_name}</strong> ({p.uhid})
                        </div>
                        <div className="text-slate-500">Phone: {p.phone}</div>
                      </div>)}
                  </div>}
              </div>}
          </div>

          {/* 2. Doctor and Department */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Department
              </label>
              <select value={selectedDeptId} onChange={e => {
              setSelectedDeptId(e.target.value);
              setSelectedDocId('');
            }} className="py-2.5 px-3 rounded-md border border-slate-300 text-sm bg-white">
                <option value="">All Departments</option>
                {departments.map(d => <option key={d.id} value={d.id}>
                    {d.name}
                  </option>)}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Consulting Doctor <span className="text-red-500">*</span>
              </label>
              <select value={selectedDocId} onChange={e => setSelectedDocId(e.target.value)} required className="py-2.5 px-3 rounded-md border border-slate-300 text-sm bg-white">
                <option value="">-- Choose Doctor --</option>
                {filteredDoctors.map(doc => <option key={doc.id} value={doc.id}>
                    {doc.full_name} (₹{doc.consultation_fee})
                  </option>)}
              </select>
            </div>
          </div>

          {/* 3. Date & Slots */}
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Date <span className="text-red-500">*</span>
              </label>
              <input type="date" min={todayStr} max={maxDateStr} value={selectedDate} onChange={e => setSelectedDate(e.target.value)} required className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Slot Selection <span className="text-red-500">*</span>
              </label>
              {slotsLoading ? <div className="text-xs text-primary p-2.5">Loading slots...</div> : availableSlots.length > 0 ? <div className="grid grid-cols-[repeat(auto-fill,minmax(85px,1fr))] gap-1.5 max-h-[110px] overflow-y-auto p-1.5 bg-slate-50 rounded-md border border-slate-200">
                  {availableSlots.map(s => {
                const isSelected = selectedSlot === s.time;
                return <button type="button" key={s.time} disabled={!s.isAvailable} onClick={() => setSelectedSlot(s.time)} className={"py-1.5 px-1 rounded text-[11px] text-center" + " " + (isSelected ? "border-2 border-primary" : s.isAvailable ? "border border-slate-300" : "border border-slate-200") + " " + (isSelected ? "bg-sky-100" : s.isAvailable ? "bg-white" : "bg-slate-100") + " " + (isSelected ? "text-primary-700" : s.isAvailable ? "text-slate-900" : "text-slate-400") + " " + (isSelected ? "font-bold" : "font-medium") + " " + (s.isAvailable ? "cursor-pointer" : "cursor-not-allowed")}>
                        {s.label}
                      </button>;
              })}
                </div> : <div className="text-xs text-slate-500 p-2.5 bg-slate-50 rounded-md">
                  {slotsMessage || 'Select doctor and date to view slots'}
                </div>}
            </div>
          </div>

          {/* 4. Consultation Fee & Reception Billing */}
          {currentDoctor && <div className="bg-green-50 border border-green-200 p-3.5 rounded-lg flex flex-col gap-2.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-green-800">
                  💰 Consultation Fee Collection
                </span>
                <span className="text-base font-extrabold text-green-700">
                  ₹{currentDoctor.consultation_fee}
                </span>
              </div>

              <div className="flex gap-5 items-center">
                <label className="text-xs flex items-center gap-1.5 cursor-pointer text-green-800">
                  <input type="checkbox" checked={isPaid} onChange={e => setIsPaid(e.target.checked)} />
                  <strong>Collect Fee at Reception Desk Now</strong>
                </label>

                {isPaid && <div className="flex gap-3 items-center">
                    <label className="text-xs flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="payMethod" value="CASH" checked={paymentMethod === 'CASH'} onChange={e => setPaymentMethod(e.target.value)} />
                      Cash
                    </label>
                    <label className="text-xs flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="payMethod" value="UPI_GPAY" checked={paymentMethod === 'UPI_GPAY'} onChange={e => setPaymentMethod(e.target.value)} />
                      UPI / GPay
                    </label>
                  </div>}
              </div>
            </div>}

          {/* Reason */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Reason for Visit / OPD Chief Complaint
            </label>
            <input type="text" value={reasonForVisit} onChange={e => setReasonForVisit(e.target.value)} placeholder="e.g. Follow-up consultation, joint pain, chest tightness..." className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={submitting || !selectedPatient || !selectedDocId || !selectedDate || !selectedSlot}>
              {submitting ? 'Booking...' : 'Issue OPD Token & Book'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}