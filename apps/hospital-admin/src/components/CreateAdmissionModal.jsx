import React, { useState, useEffect } from 'react';
export default function CreateAdmissionModal({
  isOpen,
  onClose,
  admissionApi,
  onSuccess
}) {
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Meta Options
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [wards, setWards] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);

  // Form Fields
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [deptId, setDeptId] = useState('');
  const [admissionType, setAdmissionType] = useState('PLANNED');
  const [admissionReason, setAdmissionReason] = useState('');
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState('');
  const [wardId, setWardId] = useState('');
  const [bedId, setBedId] = useState('');
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    async function loadMeta() {
      try {
        setLoadingMeta(true);
        setError(null);
        const [optRes, patRes] = await Promise.all([admissionApi.getAdmissionOptions(), admissionApi.getPatients('')]);
        if (isMounted) {
          if (optRes.success) {
            setDoctors(optRes.data.doctors || []);
            setDepartments(optRes.data.departments || []);
            setWards(optRes.data.wards || []);
            setAvailableBeds(optRes.data.availableBeds || []);
          }
          if (patRes.success) {
            setPatients(patRes.data || []);
          }
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load options');
      } finally {
        if (isMounted) setLoadingMeta(false);
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);
  if (!isOpen) return null;

  // Filter beds according to selected ward
  const filteredBeds = wardId ? availableBeds.filter(b => String(b.ward_id) === String(wardId)) : availableBeds;
  const handleDoctorChange = selectedDocId => {
    setDoctorId(selectedDocId);
    const doc = doctors.find(d => String(d.id) === String(selectedDocId));
    if (doc && doc.hospital_department_id) {
      setDeptId(String(doc.hospital_department_id));
    }
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);
    if (!patientId) {
      setError('Please select a patient to admit.');
      return;
    }
    if (!doctorId) {
      setError('Please assign an admitting doctor.');
      return;
    }
    if (!provisionalDiagnosis.trim()) {
      setError('Provisional diagnosis is required for inpatient admission.');
      return;
    }
    if (!admissionReason.trim()) {
      setError('Admission reason is required.');
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        patientId: parseInt(patientId, 10),
        admittingDoctorId: parseInt(doctorId, 10),
        hospitalDepartmentId: deptId ? parseInt(deptId, 10) : null,
        admissionType,
        admissionReason: admissionReason.trim(),
        provisionalDiagnosis: provisionalDiagnosis.trim(),
        wardId: wardId ? parseInt(wardId, 10) : null,
        bedId: bedId ? parseInt(bedId, 10) : null,
        notes: notes.trim() || null
      };
      const res = await admissionApi.createAdmission(payload);
      if (res.success) {
        onSuccess(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to create admission');
      }
    } catch (err) {
      setError(err.message || 'An unexpected error occurred during admission creation');
    } finally {
      setSubmitting(false);
    }
  };
  return <div onClick={onClose} className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div onClick={e => e.stopPropagation()} className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏥</span>
            <div>
              <h2 className="text-lg font-bold text-slate-900 m-0">
                Direct Inpatient (IPD) Admission
              </h2>
              <span className="text-xs text-slate-500">
                Register a new patient admission and assign ward/bed
              </span>
            </div>
          </div>
          <button onClick={onClose} className="border-0 bg-transparent text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-xs mb-4">
              ⚠️ {error}
            </div>}

          {loadingMeta ? <div className="text-center p-[30px] text-slate-500">
              Loading hospital admission options...
            </div> : <form id="createAdmissionForm" onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Patient Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Registered Patient <span className="text-red-600">*</span>
                </label>
                <select required value={patientId} onChange={e => setPatientId(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="">-- Choose Patient (Name / UHID) --</option>
                  {patients.map(p => <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name} ({p.uhid}) - {p.gender}, {p.phone}
                    </option>)}
                </select>
              </div>

              {/* Doctor & Department */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Admitting Doctor <span className="text-red-600">*</span>
                  </label>
                  <select required value={doctorId} onChange={e => handleDoctorChange(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                    <option value="">-- Choose Doctor --</option>
                    {doctors.map(d => <option key={d.id} value={d.id}>
                        {d.doctor_name} ({d.specialization})
                      </option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Department
                  </label>
                  <select value={deptId} onChange={e => setDeptId(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                    <option value="">-- Select Department --</option>
                    {departments.map(dept => <option key={dept.id} value={dept.id}>
                        {dept.department_name} ({dept.department_code})
                      </option>)}
                  </select>
                </div>
              </div>

              {/* Admission Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Admission Type <span className="text-red-600">*</span>
                </label>
                <div className="flex gap-3">
                  <label className={"flex-1 flex items-center gap-2 py-2.5 px-3.5 rounded-lg cursor-pointer text-xs font-semibold" + " " + (admissionType === 'PLANNED' ? "border-2 border-primary" : "border border-slate-300") + " " + (admissionType === 'PLANNED' ? "bg-sky-50" : "bg-white") + " " + (admissionType === 'PLANNED' ? "text-primary-700" : "text-slate-600")}>
                    <input type="radio" name="admType" value="PLANNED" checked={admissionType === 'PLANNED'} onChange={() => setAdmissionType('PLANNED')} />
                    📅 Planned / Elective
                  </label>

                  <label className={"flex-1 flex items-center gap-2 py-2.5 px-3.5 rounded-lg cursor-pointer text-xs font-semibold" + " " + (admissionType === 'EMERGENCY' ? "border-2 border-red-600" : "border border-slate-300") + " " + (admissionType === 'EMERGENCY' ? "bg-red-50" : "bg-white") + " " + (admissionType === 'EMERGENCY' ? "text-red-800" : "text-slate-600")}>
                    <input type="radio" name="admType" value="EMERGENCY" checked={admissionType === 'EMERGENCY'} onChange={() => setAdmissionType('EMERGENCY')} />
                    🚨 Emergency
                  </label>
                </div>
              </div>

              {/* Provisional Diagnosis */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Provisional Diagnosis / Clinical Indication <span className="text-red-600">*</span>
                </label>
                <textarea rows={2} required value={provisionalDiagnosis} onChange={e => setProvisionalDiagnosis(e.target.value)} placeholder="Clinical condition, suspected diagnosis, primary complaint..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
              </div>

              {/* Admission Reason */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Admission Reason <span className="text-red-600">*</span>
                </label>
                <textarea rows={2} required value={admissionReason} onChange={e => setAdmissionReason(e.target.value)} placeholder="Clinical justification for inpatient admission..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
              </div>

              {/* Ward & Bed Selection */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ward / Inpatient Unit
                  </label>
                  <select value={wardId} onChange={e => {
                setWardId(e.target.value);
                setBedId('');
              }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
                    <option value="">-- Select Ward (Optional) --</option>
                    {wards.map(w => <option key={w.id} value={w.id}>
                        {w.name} ({w.ward_type}) - Floor {w.floor_number || '1'}
                      </option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Available Bed
                  </label>
                  <select value={bedId} onChange={e => setBedId(e.target.value)} disabled={filteredBeds.length === 0} className={"w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" + " " + (filteredBeds.length === 0 ? "bg-slate-100" : "bg-white")}>
                    <option value="">
                      {wardId && filteredBeds.length === 0 ? 'No available beds in this ward' : '-- Select Available Bed --'}
                    </option>
                    {filteredBeds.map(b => <option key={b.id} value={b.id}>
                        Bed #{b.bed_number} ({b.ward_name}) - ₹{parseFloat(b.daily_charge).toFixed(0)}/day
                      </option>)}
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Admission Notes / Instructions
                </label>
                <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Nursing orders, special precautions, dietary orders..." className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs box-border font-sans" />
              </div>
            </form>}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} disabled={submitting} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="submit" form="createAdmissionForm" disabled={submitting || loadingMeta} className={"py-2 px-5 rounded-md border-0 bg-primary text-white text-xs font-semibold" + " " + (submitting || loadingMeta ? "cursor-not-allowed" : "cursor-pointer")}>
            {submitting ? 'Admitting Patient...' : '🏥 Confirm Admission'}
          </button>
        </div>
      </div>
    </div>;
}