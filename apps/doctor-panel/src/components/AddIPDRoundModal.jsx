import React, { useState, useEffect } from 'react';
export default function AddIPDRoundModal({
  isOpen,
  onClose,
  onSuccess,
  admission,
  apiService
}) {
  const [roundType, setRoundType] = useState('Morning Round');
  const [visitDateTime, setVisitDateTime] = useState('');
  const [patientCondition, setPatientCondition] = useState('Stable');
  const [bloodPressure, setBloodPressure] = useState('120/80');
  const [temperatureF, setTemperatureF] = useState('98.6');
  const [spo2Percentage, setSpo2Percentage] = useState('98');
  const [heartRate, setHeartRate] = useState('72');
  const [clinicalDescription, setClinicalDescription] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [notes, setNotes] = useState('');

  // Prescriptions list
  const [prescriptions, setPrescriptions] = useState([]);
  const [availableMedicines, setAvailableMedicines] = useState([]);
  const [loadingMedicines, setLoadingMedicines] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen && admission) {
      setError('');
      setRoundType('Morning Round');
      // Format now as datetime-local string YYYY-MM-DDTHH:mm
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      setVisitDateTime(`${year}-${month}-${day}T${hours}:${minutes}`);
      setPatientCondition('Stable');
      setBloodPressure('120/80');
      setTemperatureF('98.6');
      setSpo2Percentage('98');
      setHeartRate('72');
      setClinicalDescription('');
      setTreatmentPlan('');
      setNotes('');
      setPrescriptions([]);
      loadMedicines();
    }
  }, [isOpen, admission]);
  async function loadMedicines() {
    try {
      setLoadingMedicines(true);
      const res = await apiService.getPrescribableMedicines();
      setAvailableMedicines(res.data || []);
    } catch (err) {
      console.error('Failed to load prescribable medicines:', err);
    } finally {
      setLoadingMedicines(false);
    }
  }
  const handleAddMedicineRow = () => {
    if (availableMedicines.length === 0) return;
    const defaultMed = availableMedicines[0];
    setPrescriptions(prev => [...prev, {
      medicineId: defaultMed.id,
      dosage: defaultMed.strength || '1 tablet',
      frequency: 'BD',
      durationDays: 5,
      mealTiming: 'AFTER_MEAL',
      instructions: ''
    }]);
  };
  const handleRemoveMedicineRow = index => {
    setPrescriptions(prev => prev.filter((_, i) => i !== index));
  };
  const handlePrescriptionChange = (index, field, value) => {
    setPrescriptions(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: value
      };
      if (field === 'medicineId') {
        const med = availableMedicines.find(m => m.id === parseInt(value, 10));
        if (med && med.strength) {
          updated[index].dosage = med.strength;
        }
      }
      return updated;
    });
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setError('');

    // Validations
    if (!clinicalDescription.trim()) {
      setError('Clinical description / observations are mandatory for daily patient rounds.');
      return;
    }
    if (!bloodPressure.trim()) {
      setError('Blood pressure is mandatory (e.g. 120/80).');
      return;
    }
    if (!/^\d{2,3}\/\d{2,3}$/.test(bloodPressure.trim())) {
      setError('Blood pressure must be in systolic/diastolic format (e.g. 120/80).');
      return;
    }
    const temp = parseFloat(temperatureF);
    if (isNaN(temp) || temp < 70 || temp > 115) {
      setError('Temperature must be a valid number between 70.0°F and 115.0°F.');
      return;
    }
    const spo2 = parseInt(spo2Percentage, 10);
    if (isNaN(spo2) || spo2 < 50 || spo2 > 100) {
      setError('SpO2 oxygen saturation must be a percentage between 50% and 100%.');
      return;
    }
    const hr = parseInt(heartRate, 10);
    if (isNaN(hr) || hr < 20 || hr > 300) {
      setError('Heart rate must be between 20 bpm and 300 bpm.');
      return;
    }

    // Validate prescriptions if any
    for (let i = 0; i < prescriptions.length; i++) {
      const p = prescriptions[i];
      if (!p.medicineId) {
        setError(`Please select a medicine for line #${i + 1}`);
        return;
      }
      if (!p.frequency || !p.frequency.trim()) {
        setError(`Please enter a frequency for medicine #${i + 1} (e.g. BD, TID, OD)`);
        return;
      }
      const dur = parseInt(p.durationDays, 10);
      if (isNaN(dur) || dur < 1) {
        setError(`Duration for medicine #${i + 1} must be at least 1 day`);
        return;
      }
    }
    try {
      setSubmitting(true);
      await apiService.createRound({
        admissionId: admission.id,
        roundType,
        visitDateTime: visitDateTime ? new Date(visitDateTime).toISOString() : new Date().toISOString(),
        bloodPressure: bloodPressure.trim(),
        temperatureF: temp,
        spo2Percentage: spo2,
        heartRate: hr,
        patientCondition,
        clinicalDescription: clinicalDescription.trim(),
        treatmentPlan: treatmentPlan.trim() || undefined,
        notes: notes.trim() || undefined,
        prescriptions: prescriptions.map(p => ({
          medicineId: parseInt(p.medicineId, 10),
          dosage: p.dosage?.trim() || '1 unit',
          frequency: p.frequency?.trim(),
          durationDays: parseInt(p.durationDays, 10),
          mealTiming: p.mealTiming,
          instructions: p.instructions?.trim() || undefined
        }))
      });
      onSuccess(`Daily consultation round (${roundType}) recorded successfully!`);
      onClose();
    } catch (err) {
      console.error('Failed to record round:', err);
      setError(err.message || 'Failed to record daily round');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !admission) return null;
  return <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              📝 Record In-Patient Daily Consultation / Round
            </h3>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Patient: <strong>{admission.patient_name}</strong> (UHID: {admission.patient_uhid}) | Adm #{admission.admission_number}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto flex-1">
            {error && <div className="py-3 px-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs mb-[18px]">
                ⚠️ {error}
              </div>}

            {/* Inpatient Admission Summary Badge */}
            <div className="grid grid-cols-4 gap-3 py-3 px-4 bg-sky-50 border border-sky-200 rounded-lg mb-5 text-xs">
              <div>
                <span className="text-primary-700 font-medium">Ward:</span>
                <div className="font-bold text-slate-900">{admission.ward_name || 'Unassigned'}</div>
              </div>
              <div>
                <span className="text-primary-700 font-medium">Bed:</span>
                <div className="font-bold text-slate-900">
                  {admission.bed_number ? `Bed #${admission.bed_number}` : 'None'}
                </div>
              </div>
              <div>
                <span className="text-primary-700 font-medium">Admitted Since:</span>
                <div className="font-bold text-slate-900">
                  {new Date(admission.admission_date).toLocaleDateString()}
                </div>
              </div>
              <div>
                <span className="text-primary-700 font-medium">Diagnosis:</span>
                <div title={admission.provisional_diagnosis} className="font-bold text-slate-900">
                  {admission.provisional_diagnosis || 'Inpatient Review'}
                </div>
              </div>
            </div>

            {/* Section 1: Consultation Type & Vitals */}
            <div className="grid grid-cols-3 gap-4 mb-[18px]">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Consultation Type <span className="text-red-500">*</span>
                </label>
                <select value={roundType} onChange={e => setRoundType(e.target.value)} required className="w-full py-[9px] px-3 rounded-lg border border-slate-300 text-sm bg-white">
                  <option value="Morning Round">Morning Round</option>
                  <option value="Evening Visit">Evening Visit</option>
                  <option value="Emergency Review">Emergency Review</option>
                  <option value="Specialist Review">Specialist Review</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Visit Date & Time <span className="text-red-500">*</span>
                </label>
                <input type="datetime-local" value={visitDateTime} onChange={e => setVisitDateTime(e.target.value)} required className="w-full py-[9px] px-3 rounded-lg border border-slate-300 text-xs box-border" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Patient Condition <span className="text-red-500">*</span>
                </label>
                <select value={patientCondition} onChange={e => setPatientCondition(e.target.value)} required className="w-full py-[9px] px-3 rounded-lg border border-slate-300 text-sm bg-white">
                  <option value="Stable">Stable</option>
                  <option value="Critical">Critical</option>
                  <option value="Improving">Improving</option>
                  <option value="Ready for Discharge">Ready for Discharge</option>
                </select>
              </div>
            </div>

            {/* Vitals Grid (Mandatory Clinical Information) */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-[18px]">
              <div className="text-xs font-bold text-slate-900 mb-3">
                🩺 Mandatory Patient Vitals
              </div>
              <div className="grid grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Blood Pressure (BP) <span className="text-red-500">*</span>
                  </label>
                  <input type="text" value={bloodPressure} onChange={e => setBloodPressure(e.target.value)} placeholder="120/80" required className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border" />
                  <span className="text-[11px] text-slate-400">mmHg</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Temperature <span className="text-red-500">*</span>
                  </label>
                  <input type="number" step="0.1" min="70" max="115" value={temperatureF} onChange={e => setTemperatureF(e.target.value)} placeholder="98.6" required className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border" />
                  <span className="text-[11px] text-slate-400">°F</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    SpO2 <span className="text-red-500">*</span>
                  </label>
                  <input type="number" min="50" max="100" value={spo2Percentage} onChange={e => setSpo2Percentage(e.target.value)} placeholder="98" required className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border" />
                  <span className="text-[11px] text-slate-400">%</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Heart Rate <span className="text-red-500">*</span>
                  </label>
                  <input type="number" min="20" max="300" value={heartRate} onChange={e => setHeartRate(e.target.value)} placeholder="72" required className="w-full py-2 px-2.5 rounded-md border border-slate-300 text-xs box-border" />
                  <span className="text-[11px] text-slate-400">bpm</span>
                </div>
              </div>
            </div>

            {/* Clinical Description */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Clinical Description & Observations <span className="text-red-500">*</span>
              </label>
              <textarea rows={3} value={clinicalDescription} onChange={e => setClinicalDescription(e.target.value)} placeholder="Enter patient status, respiratory/cardiovascular findings, symptoms, and clinical assessment..." required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-xs box-border font-sans" />
            </div>

            {/* Treatment Plan & Clinical Notes */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Treatment Plan & Inpatient Orders
                </label>
                <textarea rows={2} value={treatmentPlan} onChange={e => setTreatmentPlan(e.target.value)} placeholder="e.g. IV Fluids at 75ml/hr, Nebulization every 6 hrs..." className="w-full py-2 px-3 rounded-lg border border-slate-300 text-xs box-border font-sans" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nursing Instructions & Notes
                </label>
                <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Keep head elevated, check blood sugar before lunch..." className="w-full py-2 px-3 rounded-lg border border-slate-300 text-xs box-border font-sans" />
              </div>
            </div>

            {/* Section 2: Inpatient Prescription Management */}
            <div className="border border-slate-200 rounded-lg p-4 bg-white mb-4">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h4 className="m-0 text-sm font-bold text-slate-900">
                    💊 Inpatient Prescriptions / Daily Round Medications
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Add medications for today's clinical round from hospital pharmacy inventory
                  </p>
                </div>
                <button type="button" onClick={handleAddMedicineRow} disabled={loadingMedicines || availableMedicines.length === 0} className="py-1.5 px-3 bg-primary text-white rounded-md border-0 text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                  ➕ Add Medication
                </button>
              </div>

              {prescriptions.length === 0 ? <div className="p-5 text-center bg-slate-50 rounded-md border border-dashed border-slate-300 text-slate-500 text-xs">
                  No medications added for this round. Click "Add Medication" if prescriptions are needed.
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5 min-w-45">Medicine</th>
                        <th className="py-2 px-2.5 w-[90px]">Dosage</th>
                        <th className="py-2 px-2.5 w-[90px]">Frequency</th>
                        <th className="py-2 px-2.5 w-[70px]">Days</th>
                        <th className="py-2 px-2.5 min-w-30">Meal Timing</th>
                        <th className="py-2 px-2.5">Instructions</th>
                        <th className="py-2 px-2.5 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {prescriptions.map((p, idx) => <tr key={idx} className="border-b border-slate-100">
                          <td className="py-2 px-2.5">
                            <select value={p.medicineId} onChange={e => handlePrescriptionChange(idx, 'medicineId', e.target.value)} className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs bg-white">
                              {availableMedicines.map(m => <option key={m.id} value={m.id}>
                                  {m.brand_name} ({m.strength || m.dosage_form}) [Stock: {m.available_stock}]
                                </option>)}
                            </select>
                          </td>

                          <td className="py-2 px-2.5">
                            <input type="text" value={p.dosage} onChange={e => handlePrescriptionChange(idx, 'dosage', e.target.value)} placeholder="500mg" className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs box-border" />
                          </td>

                          <td className="py-2 px-2.5">
                            <select value={p.frequency} onChange={e => handlePrescriptionChange(idx, 'frequency', e.target.value)} className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs bg-white">
                              <option value="OD">OD (Once daily)</option>
                              <option value="BD">BD (Twice daily)</option>
                              <option value="TID">TID (Thrice daily)</option>
                              <option value="QID">QID (Four times)</option>
                              <option value="SOS">SOS (As needed)</option>
                            </select>
                          </td>

                          <td className="py-2 px-2.5">
                            <input type="number" min="1" max="90" value={p.durationDays} onChange={e => handlePrescriptionChange(idx, 'durationDays', e.target.value)} className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs box-border" />
                          </td>

                          <td className="py-2 px-2.5">
                            <select value={p.mealTiming} onChange={e => handlePrescriptionChange(idx, 'mealTiming', e.target.value)} className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs bg-white">
                              <option value="AFTER_MEAL">After Meal</option>
                              <option value="BEFORE_MEAL">Before Meal</option>
                              <option value="WITH_MEAL">With Meal</option>
                              <option value="ANYTIME">Anytime</option>
                            </select>
                          </td>

                          <td className="py-2 px-2.5">
                            <input type="text" value={p.instructions} onChange={e => handlePrescriptionChange(idx, 'instructions', e.target.value)} placeholder="e.g. with water" className="w-full py-1.5 px-2 rounded border border-slate-300 text-xs box-border" />
                          </td>

                          <td className="py-2 px-2.5 text-center">
                            <button type="button" onClick={() => handleRemoveMedicineRow(idx)} title="Remove medication" className="border-0 bg-transparent text-red-500 cursor-pointer text-sm">
                              ✕
                            </button>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}

              <div className="mt-2.5 text-[11px] text-slate-500">
                ℹ️ <em>Inpatient prescriptions recorded here are saved for clinical inpatient tracking. Pharmacy billing and inventory stock deduction will happen only when dispensed by the hospital pharmacy.</em>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="py-3.5 px-6 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
            <button type="button" onClick={onClose} disabled={submitting} className="py-[9px] px-[18px] rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={"py-[9px] px-5 rounded-md border-0 bg-primary text-white text-xs font-semibold cursor-pointer" + " " + (submitting ? "opacity-70" : "opacity-100")}>
              {submitting ? 'Saving Daily Round...' : 'Save Daily Round'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}