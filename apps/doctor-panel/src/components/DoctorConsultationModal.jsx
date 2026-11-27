import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
export default function DoctorConsultationModal({
  isOpen,
  onClose,
  appointment,
  consultationApi,
  onConsultationSubmitted,
  onInitiateAdmission
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [medicinesList, setMedicinesList] = useState([]);
  const [loadingMedicines, setLoadingMedicines] = useState(false);
  const [medSearch, setMedSearch] = useState('');

  // Form State - Clinical Details
  const [bloodPressure, setBloodPressure] = useState('120/80');
  const [temperature, setTemperature] = useState('98.6');
  const [spo2, setSpo2] = useState('99');
  const [heartRate, setHeartRate] = useState('72');
  const [clinicalDescription, setClinicalDescription] = useState('');
  const [patientCondition, setPatientCondition] = useState('Stable');
  const [notes, setNotes] = useState('');

  // Form State - E-Prescriptions
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedMedId, setSelectedMedId] = useState('');

  // Form State - Investigation / Lab Tests
  const [labTestsList, setLabTestsList] = useState([]);
  const [selectedLabTestId, setSelectedLabTestId] = useState('');
  const [selectedLabTests, setSelectedLabTests] = useState([]);
  const [existingInvestigations, setExistingInvestigations] = useState([]);

  // Form State - Follow-up
  const [hasFollowUp, setHasFollowUp] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('10:00');
  const [followUpNotes, setFollowUpNotes] = useState('');

  // Min and Max dates for follow-up (tomorrow up to 90 days)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minFollowUpDate = tomorrow.toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxFollowUpDate = maxDate.toISOString().split('T')[0];

  // Load medicines & lab tests when modal opens
  useEffect(() => {
    if (isOpen) {
      loadMedicines();
      loadOrderableLabTests();
      if (appointment?.id) {
        loadExistingInvestigations(appointment.id);
      }
      // Reset form defaults
      setBloodPressure('120/80');
      setTemperature('98.6');
      setSpo2('99');
      setHeartRate('72');
      setClinicalDescription('');
      setPatientCondition('Stable');
      setNotes('');
      setPrescriptions([]);
      setSelectedLabTests([]);
      setSelectedLabTestId('');
      setHasFollowUp(false);
      setFollowUpDate('');
      setFollowUpTime('10:00');
      setFollowUpNotes('');
      setError(null);
    }
  }, [isOpen, appointment?.id]);
  const loadMedicines = async (search = '') => {
    try {
      setLoadingMedicines(true);
      const res = await consultationApi.getPrescribableMedicines(search);
      setMedicinesList(res.data || []);
    } catch (err) {
      console.error('Failed to load prescribable medicines:', err);
    } finally {
      setLoadingMedicines(false);
    }
  };
  const loadOrderableLabTests = async () => {
    try {
      const res = await consultationApi.getOrderableLabTests();
      setLabTestsList(res.data || []);
    } catch (err) {
      console.error('Failed to load orderable lab tests:', err);
    }
  };
  const loadExistingInvestigations = async appId => {
    try {
      const res = await consultationApi.getAppointmentInvestigations(appId);
      setExistingInvestigations(res.data || []);
    } catch (err) {
      console.error('Failed to load appointment investigations:', err);
    }
  };
  const handleAddLabTest = () => {
    if (!selectedLabTestId) return;
    const test = labTestsList.find(t => t.id === parseInt(selectedLabTestId, 10));
    if (!test) return;
    if (selectedLabTests.some(t => t.id === test.id)) {
      alert(`"${test.test_name}" is already selected for this consultation.`);
      return;
    }
    if (existingInvestigations.some(t => t.hospital_lab_test_id === test.id)) {
      alert(`"${test.test_name}" has already been ordered for this appointment.`);
      return;
    }
    setSelectedLabTests([...selectedLabTests, test]);
    setSelectedLabTestId('');
  };
  const handleRemoveLabTest = testId => {
    setSelectedLabTests(selectedLabTests.filter(t => t.id !== testId));
  };
  const handleAddMedicine = () => {
    if (!selectedMedId) return;
    const med = medicinesList.find(m => m.id === parseInt(selectedMedId, 10));
    if (!med) return;

    // Check if already added
    if (prescriptions.some(p => p.medicineId === med.id)) {
      alert(`"${med.brand_name}" is already added to this prescription.`);
      return;
    }
    setPrescriptions([...prescriptions, {
      medicineId: med.id,
      brand_name: med.brand_name,
      generic_name: med.generic_name,
      dosage_form: med.dosage_form,
      strength: med.strength,
      available_stock: med.available_stock,
      dosage: med.strength || '1 tablet',
      frequency: '1-0-1',
      durationDays: 5,
      mealTiming: 'AFTER_MEAL',
      totalQuantity: 10,
      instructions: 'Take with water after meals'
    }]);
    setSelectedMedId('');
  };
  const handleUpdateItem = (index, field, value) => {
    const updated = [...prescriptions];
    updated[index][field] = value;

    // Recalculate quantity if duration or frequency changes
    if (field === 'durationDays' || field === 'frequency') {
      const dur = parseInt(updated[index].durationDays, 10) || 5;
      let dailyMultiplier = 2;
      const freq = updated[index].frequency;
      if (freq === '1-0-0' || freq === '0-1-0' || freq === '0-0-1' || freq === 'Once Daily') dailyMultiplier = 1;else if (freq === '1-0-1' || freq === 'Twice Daily') dailyMultiplier = 2;else if (freq === '1-1-1' || freq === 'Thrice Daily') dailyMultiplier = 3;else if (freq === '1-1-1-1') dailyMultiplier = 4;
      const calcQty = dur * dailyMultiplier;
      updated[index].totalQuantity = Math.min(calcQty, updated[index].available_stock || calcQty);
    }
    setPrescriptions(updated);
  };
  const handleRemoveItem = index => {
    setPrescriptions(prescriptions.filter((_, i) => i !== index));
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!bloodPressure.trim()) {
      setError('Blood Pressure (BP) is mandatory');
      return;
    }
    const tempNum = parseFloat(temperature);
    if (isNaN(tempNum) || tempNum <= 0) {
      setError('Temperature is mandatory and must be a valid number');
      return;
    }
    const spo2Num = parseInt(spo2, 10);
    if (isNaN(spo2Num) || spo2Num < 0 || spo2Num > 100) {
      setError('SpO2 is mandatory and must be between 0 and 100%');
      return;
    }
    const hrNum = parseInt(heartRate, 10);
    if (isNaN(hrNum) || hrNum <= 0) {
      setError('Heart Rate is mandatory and must be a positive integer');
      return;
    }
    if (!clinicalDescription.trim()) {
      setError('Clinical Description is mandatory. Please provide consultation observations.');
      return;
    }
    if (!patientCondition) {
      setError('Patient Condition is mandatory');
      return;
    }

    // Prescription validation
    for (const item of prescriptions) {
      if (!item.frequency) {
        setError(`Frequency is required for ${item.brand_name}`);
        return;
      }
      if (!item.durationDays || item.durationDays <= 0) {
        setError(`Duration is required for ${item.brand_name}`);
        return;
      }
      if (!item.mealTiming) {
        setError(`Meal timing (Before Meal / After Meal) is required for ${item.brand_name}`);
        return;
      }
      if (item.totalQuantity > item.available_stock) {
        setError(`Quantity for ${item.brand_name} exceeds available stock (${item.available_stock})`);
        return;
      }
    }

    // Follow-up validation
    if (hasFollowUp) {
      if (!followUpDate) {
        setError('Follow-up Date is required when follow-up is scheduled');
        return;
      }
      if (followUpDate < minFollowUpDate) {
        setError('Follow-up Date must be a future date (tomorrow onwards)');
        return;
      }
      if (followUpDate > maxFollowUpDate) {
        setError('Follow-up Date cannot exceed the 3-month advance booking limit');
        return;
      }
    }
    try {
      setLoading(true);
      const payload = {
        appointmentId: appointment.id,
        bloodPressure: bloodPressure.trim(),
        temperature: tempNum,
        spo2: spo2Num,
        heartRate: hrNum,
        clinicalDescription: clinicalDescription.trim(),
        patientCondition,
        notes: notes.trim(),
        prescriptions: prescriptions.map(p => ({
          medicineId: p.medicineId,
          dosage: p.dosage,
          frequency: p.frequency,
          durationDays: parseInt(p.durationDays, 10),
          mealTiming: p.mealTiming,
          totalQuantity: parseInt(p.totalQuantity, 10),
          instructions: p.instructions
        })),
        followUp: hasFollowUp ? {
          followUpDate,
          followUpTime: followUpTime.length === 5 ? `${followUpTime}:00` : followUpTime,
          notes: followUpNotes.trim()
        } : undefined,
        investigations: selectedLabTests.map(t => t.id)
      };
      await consultationApi.submitConsultation(payload);
      if (onConsultationSubmitted) {
        onConsultationSubmitted();
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-primary text-white flex justify-between items-center">
          <div>
            <h2 className="m-0 text-lg font-bold flex items-center gap-2">
              <span>🩺</span> OPD Doctor Consultation & E-Prescription
            </h2>
            <div className="text-xs sm:text-sm text-sky-100 mt-0.5">
              Appointment #{appointment.id} • Token #{appointment.token_number} • Patient: {appointment.patient_name}
            </div>
          </div>
          <button onClick={onClose} className="bg-white/20 hover:bg-white/30 border-0 rounded-md text-white w-8 h-8 text-lg cursor-pointer flex items-center justify-center transition-colors">
            ✕
          </button>
        </div>

        {/* Scrollable Body Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 flex flex-col gap-[22px]">
          {/* Patient Quick Info Card */}
          <div className="bg-slate-50 rounded-xl py-3.5 px-[18px] border border-slate-200 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 text-xs">
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">Patient Name</span>
              <strong className="text-slate-900">{appointment.patient_name}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">UHID</span>
              <span className="font-mono text-primary font-bold">{appointment.uhid}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">Demographics</span>
              <span>{appointment.patient_gender || '---'} • Blood: {appointment.patient_blood_group || '---'}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">Chief Complaint</span>
              <span className="text-slate-700">{appointment.reason_for_visit || 'Routine check-up'}</span>
            </div>
          </div>

          {/* Error Banner */}
          {error && <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg py-3 px-4 text-xs">
              ⚠️ {error}
            </div>}

          {/* Section 1: Clinical Details */}
          <div className="border border-slate-200 rounded-xl py-[18px] px-5 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-4">
              <h3 className="m-0 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <span>📋</span> Clinical Details <span className="text-red-600 text-xs font-normal">(* All fields mandatory)</span>
              </h3>
              <span className="text-xs text-slate-500">
                Visit Date: <strong>{new Date().toISOString().split('T')[0]}</strong>
              </span>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              {/* BP */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Blood Pressure (BP) <span className="text-red-600">*</span>
                </label>
                <input type="text" placeholder="e.g. 120/80" value={bloodPressure} onChange={e => setBloodPressure(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              {/* Temperature */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Temperature (°F) <span className="text-red-600">*</span>
                </label>
                <input type="number" step="0.1" placeholder="e.g. 98.6" value={temperature} onChange={e => setTemperature(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              {/* SpO2 */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  SpO2 (%) <span className="text-red-600">*</span>
                </label>
                <input type="number" placeholder="e.g. 98" value={spo2} onChange={e => setSpo2(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              {/* Heart Rate */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Heart Rate (bpm) <span className="text-red-600">*</span>
                </label>
                <input type="number" placeholder="e.g. 72" value={heartRate} onChange={e => setHeartRate(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              {/* Patient Condition */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Patient Condition <span className="text-red-600">*</span>
                </label>
                <select value={patientCondition} onChange={e => setPatientCondition(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="Stable">Stable</option>
                  <option value="Critical">Critical</option>
                  <option value="Improving">Improving</option>
                  <option value="Ready for Discharge">Ready for Discharge</option>
                </select>
              </div>
            </div>

            {/* Clinical Description */}
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Clinical Description / Examination Observations <span className="text-red-600">*</span>
              </label>
              <textarea rows={3} placeholder="Enter doctor's examination findings, patient symptoms, physical diagnosis..." value={clinicalDescription} onChange={e => setClinicalDescription(e.target.value)} required className="w-full py-2.5 px-3 rounded-md border border-slate-300 text-xs font-sans" />
            </div>

            {/* Clinical Advice / Notes */}
            <div className="mt-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                General Advice & Dietary Instructions (Optional)
              </label>
              <input type="text" placeholder="e.g. Drink plenty of warm water, avoid cold exposure, adequate rest..." value={notes} onChange={e => setNotes(e.target.value)} className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
            </div>
          </div>

          {/* Section 2: Laboratory / Investigation Requests */}
          <div className="border border-slate-200 rounded-xl py-[18px] px-5 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-4">
              <div>
                <h3 className="m-0 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <span>🔬</span> Laboratory / Investigation Requests
                </h3>
                <span className="text-xs text-slate-500">
                  Order active diagnostic investigations assigned to this hospital.
                </span>
              </div>
            </div>

            {/* Test Selector Bar */}
            <div className="flex gap-2.5 items-center mb-4 flex-wrap">
              <div className="flex-[1_1_300px]">
                <select value={selectedLabTestId} onChange={e => setSelectedLabTestId(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="">-- Choose Investigation / Lab Test --</option>
                  {labTestsList.map(t => <option key={t.id} value={t.id}>
                      {t.test_name} ({t.test_code}) • {t.category} • Sample: {t.sample_type} • ₹{parseFloat(t.test_price).toFixed(2)}
                    </option>)}
                </select>
              </div>
              <LightButton variant="primary" size="small" type="button" disabled={!selectedLabTestId} onClick={handleAddLabTest}>
                + Request Investigation
              </LightButton>
            </div>

            {/* Selected Tests List */}
            {selectedLabTests.length > 0 && <div className="mb-4 border border-sky-200 bg-sky-50 rounded-lg p-3">
                <div className="text-xs font-bold text-primary-700 mb-2 uppercase">
                  Selected Investigations to Order ({selectedLabTests.length})
                </div>
                <div className="flex flex-col gap-2">
                  {selectedLabTests.map(t => <div key={t.id} className="flex justify-between items-center bg-white border border-slate-200 rounded-md py-2 px-3 text-xs">
                      <div>
                        <strong className="text-slate-900">{t.test_name}</strong>{' '}
                        <span className="text-slate-500 text-xs">({t.test_code}) • {t.category}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-emerald-600 text-xs">
                          ₹{parseFloat(t.test_price).toFixed(2)}
                        </span>
                        <button type="button" onClick={() => handleRemoveLabTest(t.id)} className="bg-transparent border-0 text-red-500 font-bold cursor-pointer text-sm">
                          ✕
                        </button>
                      </div>
                    </div>)}
                </div>
              </div>}

            {/* Previously Requested Tests for this appointment if any */}
            {existingInvestigations.length > 0 && <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs font-bold text-slate-600 mb-2 uppercase">
                  Previously Ordered Investigations for this Appointment ({existingInvestigations.length})
                </div>
                <div className="flex flex-col gap-1.5">
                  {existingInvestigations.map(inv => <div key={inv.id} className="flex justify-between items-center bg-white border border-slate-200 rounded-md py-1.5 px-3 text-xs">
                      <div>
                        <strong>{inv.test_name}</strong> ({inv.test_code}) • {inv.category}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={"text-[11px] font-bold py-0.5 px-2 rounded-xl" + " " + (inv.test_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (inv.test_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                          {inv.test_status}
                        </span>
                        <span className={"text-[11px] font-semibold" + " " + (inv.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                          ₹{inv.amount_charged} ({inv.payment_status})
                        </span>
                      </div>
                    </div>)}
                </div>
              </div>}
          </div>

          {/* Section 3: E-Prescription Details */}
          <div className="border border-slate-200 rounded-xl py-[18px] px-5 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-4">
              <div>
                <h3 className="m-0 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <span>💊</span> E-Prescription Management
                </h3>
                <span className="text-xs text-slate-500">
                  Select existing hospital medicines with active stock. Stock is not deducted until pharmacy dispensing.
                </span>
              </div>
            </div>

            {/* Medicine Selector Bar */}
            <div className="flex gap-2.5 items-center mb-4 flex-wrap">
              <div className="flex-[1_1_300px]">
                <select value={selectedMedId} onChange={e => setSelectedMedId(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="">-- Choose Medicine from Active Inventory --</option>
                  {medicinesList.map(m => <option key={m.id} value={m.id}>
                      {m.brand_name} ({m.generic_name} {m.strength}) • Form: {m.dosage_form} • Stock: {m.available_stock} units
                    </option>)}
                </select>
              </div>
              <LightButton variant="primary" size="small" type="button" disabled={!selectedMedId} onClick={handleAddMedicine}>
                + Add to Prescription
              </LightButton>
            </div>

            {/* Prescribed Items Table */}
            {prescriptions.length === 0 ? <div className="p-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300 text-slate-500 text-xs">
                No medicines added to this prescription yet. Select a medicine from above.
              </div> : <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 border-b-2 border-slate-200">
                      <th className="py-2 px-2.5">Medicine</th>
                      <th className="py-2 px-2.5">Frequency *</th>
                      <th className="py-2 px-2.5">Duration (Days) *</th>
                      <th className="py-2 px-2.5">Meal Timing *</th>
                      <th className="py-2 px-2.5">Qty (Stock)</th>
                      <th className="py-2 px-2.5">Instructions</th>
                      <th className="py-2 px-2.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prescriptions.map((p, idx) => <tr key={p.medicineId} className="border-b border-slate-100">
                        <td className="py-2 px-2.5">
                          <strong className="text-slate-900 block">{p.brand_name}</strong>
                          <span className="text-slate-500 text-[11px]">{p.generic_name} ({p.strength})</span>
                        </td>
                        <td className="py-2 px-2.5">
                          <select value={p.frequency} onChange={e => handleUpdateItem(idx, 'frequency', e.target.value)} className="py-1.5 px-2 rounded border border-slate-300 text-xs">
                            <option value="1-0-1">1-0-1 (Twice Daily)</option>
                            <option value="1-0-0">1-0-0 (Morning Only)</option>
                            <option value="0-0-1">0-0-1 (Night Only)</option>
                            <option value="1-1-1">1-1-1 (Thrice Daily)</option>
                            <option value="Once Daily">Once Daily</option>
                            <option value="Twice Daily">Twice Daily</option>
                            <option value="As Needed (SOS)">As Needed (SOS)</option>
                          </select>
                        </td>
                        <td className="py-2 px-2.5 w-[90px]">
                          <input type="number" min="1" max="90" value={p.durationDays} onChange={e => handleUpdateItem(idx, 'durationDays', e.target.value)} className="w-[70px] py-1.5 px-2 rounded border border-slate-300 text-xs" />
                        </td>
                        <td className="py-2 px-2.5">
                          <select value={p.mealTiming} onChange={e => handleUpdateItem(idx, 'mealTiming', e.target.value)} className="py-1.5 px-2 rounded border border-slate-300 text-xs">
                            <option value="AFTER_MEAL">After Meal</option>
                            <option value="BEFORE_MEAL">Before Meal</option>
                            <option value="WITH_MEAL">With Meal</option>
                            <option value="ANYTIME">Anytime</option>
                          </select>
                        </td>
                        <td className="py-2 px-2.5 w-[90px]">
                          <input type="number" min="1" max={p.available_stock} value={p.totalQuantity} onChange={e => handleUpdateItem(idx, 'totalQuantity', parseInt(e.target.value, 10))} className={"w-15 py-1.5 px-2 rounded text-xs" + " " + (p.totalQuantity > p.available_stock ? "border-2 border-red-500" : "border border-slate-300")} />
                          <span className="text-[11px] text-slate-500 block">/{p.available_stock}</span>
                        </td>
                        <td className="py-2 px-2.5">
                          <input type="text" placeholder="Special directions..." value={p.instructions} onChange={e => handleUpdateItem(idx, 'instructions', e.target.value)} className="w-[130px] py-1.5 px-2 rounded border border-slate-300 text-xs" />
                        </td>
                        <td className="py-2 px-2.5 text-center">
                          <button type="button" onClick={() => handleRemoveItem(idx)} title="Remove" className="bg-transparent border-0 text-red-500 cursor-pointer text-sm">
                            🗑️
                          </button>
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>}
          </div>

          {/* Section 3: Follow-Up Appointment */}
          <div className="border border-slate-200 rounded-xl py-[18px] px-5 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3.5">
              <h3 className="m-0 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <span>📅</span> Follow-up Appointment
              </h3>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-primary">
                <input type="checkbox" checked={hasFollowUp} onChange={e => setHasFollowUp(e.target.checked)} />
                Schedule Next Follow-Up
              </label>
            </div>

            {hasFollowUp ? <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Follow-Up Date <span className="text-red-600">*</span>
                  </label>
                  <input type="date" min={minFollowUpDate} max={maxFollowUpDate} value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} required className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
                  <span className="text-[11px] text-slate-500">Allowed within next 3 months (90 days)</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Consultation Time Slot
                  </label>
                  <input type="time" value={followUpTime} onChange={e => setFollowUpTime(e.target.value)} className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
                </div>

                <div className="col-span-full">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Follow-up Instructions / Reason
                  </label>
                  <input type="text" placeholder="e.g. Review blood pressure and check recovery progress after 2 weeks" value={followUpNotes} onChange={e => setFollowUpNotes(e.target.value)} className="w-full py-2 px-3 rounded-md border border-slate-300 text-xs" />
                  <span className="text-[11px] text-emerald-600 mt-1 block">
                    ℹ️ Follow-up appointment will be stored in both the Follow-Up table and Appointment table with <strong>Confirmed</strong> status by default.
                  </span>
                </div>
              </div> : <div className="text-xs text-slate-500">
                No follow-up appointment requested. Check the box above if a follow-up consultation is needed.
              </div>}
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end items-center gap-3 pt-4 border-t border-slate-200">
            {onInitiateAdmission && <button type="button" onClick={() => {
            onClose();
            onInitiateAdmission(appointment);
          }} className="py-2 px-3.5 rounded-md border border-[#C4B5FD] bg-purple-50 text-purple-600 text-xs font-semibold cursor-pointer mr-auto inline-flex items-center gap-1.5">
                🏥 Patient Requires IPD Admission
              </button>}
            <LightButton variant="secondary" type="button" onClick={onClose} disabled={loading}>
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={loading}>
              {loading ? 'Submitting Consultation...' : '✅ Submit Consultation & Complete'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}