import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
export function ViewPatientModal({
  isOpen,
  onClose,
  patientId,
  apiService,
  onEditClick
}) {
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('clinical'); // 'clinical' | 'demographics'

  useEffect(() => {
    if (isOpen && patientId) {
      loadPatientDetails();
    } else {
      setPatient(null);
    }
  }, [isOpen, patientId]);
  const loadPatientDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getPatientById(patientId);
      setPatient(res.data);
    } catch (err) {
      console.error('Failed to load patient details:', err);
      setError(err.message || 'Failed to retrieve patient profile');
    } finally {
      setLoading(false);
    }
  };
  const calculateAge = dobString => {
    if (!dobString) return '---';
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDate = new Date(diffMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-3.5">
            <div className="w-[46px] h-[46px] rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-2xl">
              🧑‍⚕️
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 m-0">
                {patient?.full_name || 'Patient Health Record'}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-slate-500">UHID:</span>
                <span className="font-mono text-xs font-semibold bg-slate-100 py-0.5 px-1.5 rounded text-primary">
                  {patient?.uhid || '---'}
                </span>
                <span className="text-xs text-slate-500">•</span>
                <span className="text-xs text-slate-500">
                  {patient ? `${calculateAge(patient.date_of_birth)} yrs, ${patient.gender}` : ''}
                </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 py-0 px-6">
          <button type="button" onClick={() => setActiveTab('clinical')} className={"py-3 px-4 bg-transparent border-0 cursor-pointer text-sm" + " " + (activeTab === 'clinical' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'clinical' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'clinical' ? "font-semibold" : "font-medium")}>
            🩺 Clinical History & Allergies
          </button>
          <button type="button" onClick={() => setActiveTab('demographics')} className={"py-3 px-4 bg-transparent border-0 cursor-pointer text-sm" + " " + (activeTab === 'demographics' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'demographics' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'demographics' ? "font-semibold" : "font-medium")}>
            👤 Demographics & Contacts
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? <div className="p-10 text-center text-slate-500">
              Loading patient medical record...
            </div> : error ? <div className="bg-red-50 p-3.5 rounded-md text-red-800">
              ⚠️ {error}
            </div> : patient ? activeTab === 'clinical' ? (/* Clinical Tab */
        <div className="flex flex-col gap-5">
                {/* Blood Group & Key Vitals summary */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 bg-red-50 rounded-lg border border-red-200">
                    <div className="text-xs text-red-800 font-medium">Blood Group</div>
                    <div className="text-xl font-bold text-red-700 mt-0.5">
                      {patient.blood_group}
                    </div>
                  </div>
                  <div className="p-3.5 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="text-xs text-accent font-medium">Portal Online Status</div>
                    <div className="text-sm font-semibold text-blue-700 mt-1">
                      {patient.user_id ? 'Portal Account Active' : 'Offline / In-Hospital Only'}
                    </div>
                  </div>
                </div>

                {/* Longitudinal Allergies */}
                <div>
                  <h4 className="mb-2.5 text-sm font-semibold text-slate-900">
                    Longitudinal Allergies ({patient.allergies?.length || 0})
                  </h4>
                  {patient.allergies?.length === 0 ? <div className="p-3 bg-slate-50 rounded-md text-xs text-slate-500">
                      No known allergies recorded.
                    </div> : <div className="flex flex-col gap-2">
                      {patient.allergies.map(a => <div key={a.id} className="py-3 px-3.5 bg-amber-50 border border-amber-200 rounded-md flex justify-between items-center">
                          <div>
                            <span className="font-semibold text-amber-800">{a.allergen}</span>
                            {a.reaction && <span className="text-xs text-amber-900 ml-2">
                                ({a.reaction})
                              </span>}
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className={"text-[11px] font-bold py-0.5 px-2 rounded-xl" + " " + (a.severity === 'SEVERE' ? "bg-red-100" : "bg-amber-100") + " " + (a.severity === 'SEVERE' ? "text-red-600" : "text-amber-700")}>
                              {a.severity}
                            </span>
                            <span className="text-xs text-gray-400">{formatDate(a.recorded_at)}</span>
                          </div>
                        </div>)}
                    </div>}
                </div>

                {/* Chronic Conditions */}
                <div>
                  <h4 className="mb-2.5 text-sm font-semibold text-slate-900">
                    Chronic Conditions ({patient.chronicConditions?.length || 0})
                  </h4>
                  {patient.chronicConditions?.length === 0 ? <div className="p-3 bg-slate-50 rounded-md text-xs text-slate-500">
                      No chronic conditions reported.
                    </div> : <div className="flex flex-col gap-2">
                      {patient.chronicConditions.map(c => <div key={c.id} className="py-3 px-3.5 bg-slate-50 border border-slate-200 rounded-md">
                          <div className="font-semibold text-slate-900">{c.condition_name}</div>
                          {c.diagnosed_year && <div className="text-xs text-slate-500 mt-0.5">
                              Diagnosed Year: {c.diagnosed_year}
                            </div>}
                          {c.notes && <div className="text-xs text-slate-700 mt-1">
                              {c.notes}
                            </div>}
                        </div>)}
                    </div>}
                </div>
              </div>) : (/* Demographics Tab */
        <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500">Contact Phone</div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {patient.phone}
                    </div>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500">Email Address</div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {patient.email || 'Not provided'}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">Residential Address</div>
                  <div className="text-sm text-slate-900 mt-0.5">
                    {patient.address || 'Address not recorded'}
                    {patient.postal_code ? ` - ${patient.postal_code}` : ''}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-xs font-semibold text-slate-900 mb-2">
                    Emergency Contact
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <span className="text-slate-500">Name:</span>{' '}
                      <strong>{patient.emergency_contact_name || '---'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Relation:</span>{' '}
                      <strong>{patient.emergency_contact_relation || '---'}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Phone:</span>{' '}
                      <strong>{patient.emergency_contact_phone || '---'}</strong>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-400 border-t border-slate-200 pt-3">
                  Registered on: {formatDate(patient.created_at)}
                  {patient.creator_name ? ` by ${patient.creator_name}` : ''}
                </div>
              </div>) : null}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
          <div>
            {patient && onEditClick && <LightButton variant="secondary" onClick={() => {
            onClose();
            onEditClick(patient);
          }}>
                ✏️ Edit Patient Profile
              </LightButton>}
          </div>
          <LightButton variant="primary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>
    </div>;
}