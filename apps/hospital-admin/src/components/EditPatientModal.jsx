import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
export function EditPatientModal({
  isOpen,
  onClose,
  patient,
  onUpdated,
  apiService
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'MALE',
    bloodGroup: 'UNKNOWN',
    phone: '',
    email: '',
    address: '',
    postalCode: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    newAllergy: '',
    newAllergySeverity: 'MODERATE',
    newAllergyReaction: ''
  });
  const [metadata, setMetadata] = useState({
    genders: [],
    bloodGroups: []
  });
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  useEffect(() => {
    if (isOpen && patient) {
      setApiError(null);
      setFormErrors({});
      setFormData({
        firstName: patient.first_name || '',
        lastName: patient.last_name || '',
        dateOfBirth: patient.date_of_birth ? patient.date_of_birth.split('T')[0] : '',
        gender: patient.gender || 'MALE',
        bloodGroup: patient.blood_group || 'UNKNOWN',
        phone: patient.phone || '',
        email: patient.email || '',
        address: patient.address || '',
        postalCode: patient.postal_code || '',
        emergencyContactName: patient.emergency_contact_name || '',
        emergencyContactRelation: patient.emergency_contact_relation || '',
        emergencyContactPhone: patient.emergency_contact_phone || '',
        newAllergy: '',
        newAllergySeverity: 'MODERATE',
        newAllergyReaction: ''
      });
      loadFormMeta();
    }
  }, [isOpen, patient]);
  const loadFormMeta = async () => {
    try {
      const data = await apiService.getPatientMeta();
      setMetadata({
        genders: data.genders || ['MALE', 'FEMALE', 'OTHER'],
        bloodGroups: data.bloodGroups || ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN']
      });
    } catch (err) {
      console.error('Failed to load patient meta:', err);
    }
  };
  const handleChange = e => {
    const {
      name,
      value
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };
  const validate = () => {
    const errors = {};
    if (!formData.firstName.trim()) errors.firstName = 'First name is required';
    if (!formData.lastName.trim()) errors.lastName = 'Last name is required';
    if (!formData.phone.trim()) errors.phone = 'Phone number is required';
    if (formData.email.trim() && !isValidEmail(formData.email.trim())) {
      errors.email = 'Invalid email address format';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };
  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setSubmitting(true);
      setApiError(null);
      const payload = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        address: formData.address.trim() || null,
        postalCode: formData.postalCode.trim() || null,
        emergencyContactName: formData.emergencyContactName.trim() || null,
        emergencyContactRelation: formData.emergencyContactRelation.trim() || null,
        emergencyContactPhone: formData.emergencyContactPhone.trim() || null,
        newAllergy: formData.newAllergy.trim() ? {
          allergen: formData.newAllergy.trim(),
          severity: formData.newAllergySeverity,
          reaction: formData.newAllergyReaction.trim() || undefined
        } : undefined
      };
      const res = await apiService.updatePatient(patient.id, payload);
      if (onUpdated) {
        onUpdated(res.data);
      }
      onClose();
    } catch (err) {
      console.error('Update patient error:', err);
      setApiError(err.message || 'Failed to update patient profile');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !patient) return null;
  return <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-900 m-0">
              Edit Patient Profile
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Update demographics for <strong>{patient.full_name}</strong> (UHID: {patient.uhid})
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          <form id="edit-patient-form" onSubmit={handleSubmit}>
            {apiError && <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-md text-xs mb-[18px]">
                ⚠️ {apiError}
              </div>}

            <div className="flex flex-col gap-4">
              {/* Names */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.firstName ? "border-red-500" : "border-slate-300")} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.lastName ? "border-red-500" : "border-slate-300")} />
                </div>
              </div>

              {/* DOB, Gender, Blood Group */}
              <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Date of Birth
                  </label>
                  <input type="date" name="dateOfBirth" value={formData.dateOfBirth} onChange={handleChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Gender
                  </label>
                  <select name="gender" value={formData.gender} onChange={handleChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white box-border">
                    {metadata.genders.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Blood Group
                  </label>
                  <select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white box-border">
                    {metadata.bloodGroups.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.phone ? "border-red-500" : "border-slate-300")} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email
                  </label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.email ? "border-red-500" : "border-slate-300")} />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Address
                </label>
                <textarea name="address" value={formData.address} onChange={handleChange} rows={2} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border font-sans" />
              </div>

              {/* Emergency Contact */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-xs font-semibold text-slate-700 mb-2.5">
                  Emergency Contact
                </div>
                <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3">
                  <input type="text" name="emergencyContactName" value={formData.emergencyContactName} onChange={handleChange} placeholder="Contact Name" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                  <input type="text" name="emergencyContactRelation" value={formData.emergencyContactRelation} onChange={handleChange} placeholder="Relationship" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                  <input type="tel" name="emergencyContactPhone" value={formData.emergencyContactPhone} onChange={handleChange} placeholder="Emergency Phone" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                </div>
              </div>

              {/* Append Clinical Allergy (Preserves History) */}
              <div className="bg-amber-100 border border-amber-300 rounded-lg p-3.5">
                <div className="text-xs font-semibold text-amber-800 mb-1">
                  Record New Allergy (Appends to Longitudinal History)
                </div>
                <div className="text-xs text-amber-700 mb-2.5">
                  Existing recorded allergies remain preserved and are never overwritten.
                </div>

                <div className="grid grid-cols-[1.5fr_1fr] gap-2.5 mb-2">
                  <input type="text" name="newAllergy" value={formData.newAllergy} onChange={handleChange} placeholder="Allergen name (e.g. Latex, Ibuprofen)" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                  <select name="newAllergySeverity" value={formData.newAllergySeverity} onChange={handleChange} className="py-2 px-2.5 border border-slate-300 rounded-md text-xs bg-white">
                    <option value="MILD">MILD</option>
                    <option value="MODERATE">MODERATE</option>
                    <option value="SEVERE">SEVERE</option>
                  </select>
                </div>
                <input type="text" name="newAllergyReaction" value={formData.newAllergyReaction} onChange={handleChange} placeholder="Reaction details (e.g. Rash, Breathing difficulty)" className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </LightButton>
          <LightButton variant="primary" type="submit" form="edit-patient-form" disabled={submitting}>
            {submitting ? 'Saving Changes...' : 'Save Profile Changes'}
          </LightButton>
        </div>
      </div>
    </div>;
}