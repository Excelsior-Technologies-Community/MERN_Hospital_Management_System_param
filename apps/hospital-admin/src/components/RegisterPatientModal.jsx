import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
export function RegisterPatientModal({
  isOpen,
  onClose,
  onCreated,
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
    uhid: '',
    createPortalAccount: false,
    initialAllergy: '',
    allergySeverity: 'MODERATE'
  });
  const [metadata, setMetadata] = useState({
    genders: [],
    bloodGroups: []
  });
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (isOpen) {
      setApiError(null);
      setFormErrors({});
      setCreatedResult(null);
      setCopied(false);
      setFormData({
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
        uhid: '',
        createPortalAccount: false,
        initialAllergy: '',
        allergySeverity: 'MODERATE'
      });
      loadFormMeta();
    }
  }, [isOpen]);
  const loadFormMeta = async () => {
    try {
      setLoadingMeta(true);
      const data = await apiService.getPatientMeta();
      setMetadata({
        genders: data.genders || ['MALE', 'FEMALE', 'OTHER'],
        bloodGroups: data.bloodGroups || ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN']
      });
    } catch (err) {
      console.error('Failed to load patient meta:', err);
    } finally {
      setLoadingMeta(false);
    }
  };
  const handleChange = e => {
    const {
      name,
      value,
      type,
      checked
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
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
    if (!formData.dateOfBirth) errors.dateOfBirth = 'Date of birth is required';
    if (!formData.gender) errors.gender = 'Gender is required';
    if (!formData.phone.trim()) errors.phone = 'Phone number is required';
    if (formData.email.trim() && !isValidEmail(formData.email.trim())) {
      errors.email = 'Invalid email address format';
    }
    if (formData.createPortalAccount && !formData.email.trim()) {
      errors.email = 'Email is required to enable patient portal access';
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
        email: formData.email.trim() || undefined,
        address: formData.address.trim() || undefined,
        postalCode: formData.postalCode.trim() || undefined,
        emergencyContactName: formData.emergencyContactName.trim() || undefined,
        emergencyContactRelation: formData.emergencyContactRelation.trim() || undefined,
        emergencyContactPhone: formData.emergencyContactPhone.trim() || undefined,
        uhid: formData.uhid.trim() || undefined,
        createPortalAccount: formData.createPortalAccount,
        initialAllergies: formData.initialAllergy.trim() ? [{
          allergen: formData.initialAllergy.trim(),
          severity: formData.allergySeverity
        }] : undefined
      };
      const res = await apiService.createPatient(payload);
      setCreatedResult({
        patient: res.data.patient,
        temporaryPassword: res.data.temporaryPassword
      });
      if (onCreated) {
        onCreated(res.data.patient);
      }
    } catch (err) {
      console.error('Patient registration error:', err);
      setApiError(err.message || 'Failed to register patient');
    } finally {
      setSubmitting(false);
    }
  };
  const copyToClipboard = () => {
    if (!createdResult?.temporaryPassword) return;
    navigator.clipboard.writeText(createdResult.temporaryPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-900 m-0">
              {createdResult ? 'Patient Registration Successful' : 'Register New Patient'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {createdResult ? 'Patient record created and assigned hospital-scoped UHID' : 'Hospital-scoped patient profile with automatic UHID allocation'}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {createdResult ? (/* Registration Success Display */
        <div className="flex flex-col gap-5">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
                <div className="text-3xl">✅</div>
                <div>
                  <h4 className="m-0 text-base font-semibold text-green-800">
                    {createdResult.patient.full_name} Registered
                  </h4>
                  <p className="mt-1 text-xs text-green-700">
                    Allocated Unique Hospital Identification Number (UHID):{' '}
                    <strong className="font-mono text-sm">
                      {createdResult.patient.uhid}
                    </strong>
                  </p>
                </div>
              </div>

              {createdResult.temporaryPassword && <div className="bg-slate-50 border border-slate-300 rounded-lg p-5">
                  <div className="text-xs font-semibold text-slate-600 mb-2">
                    Patient Online Portal Credentials
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="text-xs text-slate-500">Portal Username / Email</label>
                      <div className="text-sm font-medium text-slate-900 mt-0.5">
                        {createdResult.patient.email}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-slate-500">Temporary Portal Password</label>
                      <div className="flex gap-2 mt-1">
                        <input type="text" readOnly value={createdResult.temporaryPassword} className="flex-1 py-2.5 px-3.5 bg-white border border-slate-300 rounded-md font-mono text-sm font-semibold text-slate-900" />
                        <LightButton type="button" variant={copied ? 'success' : 'primary'} onClick={copyToClipboard}>
                          {copied ? '✓ Copied' : '📋 Copy'}
                        </LightButton>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 text-xs text-amber-700 bg-amber-100 py-2.5 px-3 rounded-md">
                    ⚠️ The patient must change this temporary password upon first login to the Patient Portal.
                  </div>
                </div>}
            </div>) : (/* Registration Form */
        <form id="register-patient-form" onSubmit={handleSubmit}>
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
                    <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="e.g. Ramesh" className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.firstName ? "border-red-500" : "border-slate-300")} />
                    {formErrors.firstName && <span className="text-xs text-red-500 mt-1 block">
                        {formErrors.firstName}
                      </span>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Last Name <span className="text-red-500">*</span>
                    </label>
                    <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="e.g. Patel" className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.lastName ? "border-red-500" : "border-slate-300")} />
                    {formErrors.lastName && <span className="text-xs text-red-500 mt-1 block">
                        {formErrors.lastName}
                      </span>}
                  </div>
                </div>

                {/* DOB, Gender, Blood Group */}
                <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Date of Birth <span className="text-red-500">*</span>
                    </label>
                    <input type="date" name="dateOfBirth" value={formData.dateOfBirth} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.dateOfBirth ? "border-red-500" : "border-slate-300")} />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Gender <span className="text-red-500">*</span>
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
                      Contact Phone <span className="text-red-500">*</span>
                    </label>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="e.g. +91 9876543210" className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.phone ? "border-red-500" : "border-slate-300")} />
                    {formErrors.phone && <span className="text-xs text-red-500 mt-1 block">
                        {formErrors.phone}
                      </span>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email Address (Optional)
                    </label>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="e.g. patient@example.com" className={"w-full py-[9px] px-3 border rounded-md text-sm box-border" + " " + (formErrors.email ? "border-red-500" : "border-slate-300")} />
                    {formErrors.email && <span className="text-xs text-red-500 mt-1 block">
                        {formErrors.email}
                      </span>}
                  </div>
                </div>

                {/* UHID & Address */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Custom UHID (Optional)
                    </label>
                    <input type="text" name="uhid" value={formData.uhid} onChange={handleChange} placeholder="Leave blank for automatic allocation" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Postal Code
                    </label>
                    <input type="text" name="postalCode" value={formData.postalCode} onChange={handleChange} placeholder="e.g. 560001" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                  </div>
                </div>

                {/* Residential Address */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Residential Address
                  </label>
                  <textarea name="address" value={formData.address} onChange={handleChange} rows={2} placeholder="Street, locality, landmark..." className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border font-sans" />
                </div>

                {/* Emergency Contact */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs font-semibold text-slate-700 mb-2.5">
                    Emergency Contact (Optional)
                  </div>
                  <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3">
                    <input type="text" name="emergencyContactName" value={formData.emergencyContactName} onChange={handleChange} placeholder="Contact Name" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                    <input type="text" name="emergencyContactRelation" value={formData.emergencyContactRelation} onChange={handleChange} placeholder="Relationship (e.g. Spouse)" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                    <input type="tel" name="emergencyContactPhone" value={formData.emergencyContactPhone} onChange={handleChange} placeholder="Emergency Phone" className="py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
                  </div>
                </div>

                {/* Initial Allergy Entry */}
                <div className="grid grid-cols-[2fr_1fr] gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Known Allergy (Optional)
                    </label>
                    <input type="text" name="initialAllergy" value={formData.initialAllergy} onChange={handleChange} placeholder="e.g. Penicillin, Peanuts" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Severity
                    </label>
                    <select name="allergySeverity" value={formData.allergySeverity} onChange={handleChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white box-border">
                      <option value="MILD">MILD</option>
                      <option value="MODERATE">MODERATE</option>
                      <option value="SEVERE">SEVERE</option>
                    </select>
                  </div>
                </div>

                {/* Online Portal Account Checkbox */}
                <div className="flex items-center gap-2.5 py-3 px-3.5 bg-blue-50 rounded-lg border border-blue-200">
                  <input type="checkbox" id="createPortalAccount" name="createPortalAccount" checked={formData.createPortalAccount} onChange={handleChange} className="w-4 h-4 cursor-pointer" />
                  <label htmlFor="createPortalAccount" className="text-xs text-accent cursor-pointer font-medium">
                    Provision Online Patient Portal Account (Generates temporary login credentials)
                  </label>
                </div>
              </div>
            </form>)}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          {createdResult ? <LightButton variant="primary" onClick={onClose}>
              Done
            </LightButton> : <>
              <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </LightButton>
              <LightButton variant="primary" type="submit" form="register-patient-form" disabled={submitting || loadingMeta}>
                {submitting ? 'Registering Patient...' : 'Register Patient'}
              </LightButton>
            </>}
        </div>
      </div>
    </div>;
}