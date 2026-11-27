import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
export function AddDoctorModal({
  isOpen,
  onClose,
  onCreated,
  apiService
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    departmentId: '',
    designationId: '',
    medicalLicenseNumber: '',
    specialization: '',
    qualification: '',
    experienceYears: '0',
    consultationFee: '0',
    bio: '',
    password: ''
  });
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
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
        email: '',
        phone: '',
        departmentId: '',
        designationId: '',
        medicalLicenseNumber: '',
        specialization: '',
        qualification: '',
        experienceYears: '0',
        consultationFee: '0',
        bio: '',
        password: ''
      });
      loadFormMeta();
    }
  }, [isOpen]);
  const loadFormMeta = async () => {
    try {
      setLoadingMeta(true);
      const meta = await apiService.getDoctorMeta();
      setDepartments(meta.departments || []);
      setDesignations(meta.designations || []);
      if (meta.departments?.length > 0) {
        setFormData(prev => ({
          ...prev,
          departmentId: meta.departments[0].id
        }));
      }
    } catch (err) {
      console.error('Failed to load form options:', err);
      setApiError(err.message || 'Failed to load hospital departments and designations');
    } finally {
      setLoadingMeta(false);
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
    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!isValidEmail(formData.email)) {
      errors.email = 'Invalid email address format';
    }
    if (!formData.departmentId) errors.departmentId = 'Department is required';
    if (!formData.medicalLicenseNumber.trim()) errors.medicalLicenseNumber = 'Medical license number is required';
    if (!formData.specialization.trim()) errors.specialization = 'Specialization is required';
    if (!formData.qualification.trim()) errors.qualification = 'Medical qualification is required';
    if (isNaN(Number(formData.experienceYears)) || Number(formData.experienceYears) < 0) {
      errors.experienceYears = 'Experience must be a positive number';
    }
    if (isNaN(Number(formData.consultationFee)) || Number(formData.consultationFee) < 0) {
      errors.consultationFee = 'Consultation fee must be a positive number';
    }
    return errors;
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setApiError(null);
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiService.createDoctor({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || undefined,
        departmentId: parseInt(formData.departmentId, 10),
        designationId: formData.designationId ? parseInt(formData.designationId, 10) : undefined,
        medicalLicenseNumber: formData.medicalLicenseNumber.trim(),
        specialization: formData.specialization.trim(),
        qualification: formData.qualification.trim(),
        experienceYears: parseInt(formData.experienceYears, 10) || 0,
        consultationFee: parseFloat(formData.consultationFee) || 0.0,
        bio: formData.bio.trim() || undefined,
        password: formData.password.trim() || undefined
      });
      setCreatedResult(res.data);
      if (onCreated) onCreated(res.data.doctor);
    } catch (err) {
      setApiError(err.message || 'Failed to create doctor account');
    } finally {
      setSubmitting(false);
    }
  };
  const handleCopyPassword = () => {
    if (createdResult?.temporaryPassword) {
      navigator.clipboard.writeText(createdResult.temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Add New Doctor
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Create a clinical doctor user account and register professional hospital credentials
            </p>
          </div>
          <button onClick={onClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 leading-none py-1 px-2">
            ×
          </button>
        </div>

        {/* Content: Credential confirmation screen or Creation form */}
        {createdResult ? <div className="p-6 overflow-y-auto">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-5 flex gap-3">
              <div className="text-emerald-600 text-xl font-bold">✓</div>
              <div>
                <h4 className="mb-1 text-sm font-semibold text-emerald-800">
                  Doctor Account Created Successfully!
                </h4>
                <p className="m-0 text-xs text-emerald-700">
                  The doctor account has been provisioned and assigned to{' '}
                  <strong>{createdResult.doctor.department_name}</strong>.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-5">
              <div className="mb-3">
                <span className="text-xs text-slate-500 block uppercase">
                  Doctor Name
                </span>
                <strong className="text-sm text-slate-900">
                  Dr. {createdResult.doctor.full_name}
                </strong>
                <span className="text-xs text-slate-500 ml-2">
                  ({createdResult.doctor.specialization})
                </span>
              </div>

              <div className="mb-3.5">
                <span className="text-xs text-slate-500 block uppercase">
                  Portal Login Email
                </span>
                <strong className="text-sm text-slate-900">
                  {createdResult.doctor.email}
                </strong>
              </div>

              <div>
                <span className="text-xs text-slate-500 block uppercase mb-1">
                  Secure Temporary Password
                </span>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white py-2 px-3 rounded-md border border-slate-300 font-mono text-sm text-slate-900 font-bold tracking-wider">
                    {createdResult.temporaryPassword}
                  </code>
                  <LightButton variant="secondary" onClick={handleCopyPassword} className="whitespace-nowrap">
                    {copied ? 'Copied!' : 'Copy Password'}
                  </LightButton>
                </div>
              </div>
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-md py-2.5 px-3.5 text-xs text-sky-800 mb-3 flex items-center gap-2">
              <span>📧</span>
              <span>
                An official email with these login credentials and the Doctor Portal link has been sent to <strong>{createdResult.doctor.email}</strong>.
              </span>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-md py-3 px-3.5 text-xs text-amber-800 mb-6">
              <strong>Policy Note:</strong> The doctor will log in at the Doctor Portal (Port 3003) and will be forced to change this temporary password upon their first sign-in.
            </div>

            <div className="flex justify-end">
              <LightButton variant="primary" onClick={onClose}>
                Done & Return to Doctor List
              </LightButton>
            </div>
          </div> : <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto flex-1">
              {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-[18px]">
                  <strong>Error:</strong> {apiError}
                </div>}

              {loadingMeta ? <div className="text-center py-[30px] px-0 text-slate-500 text-sm">
                  Loading departments and designations...
                </div> : <div className="flex flex-col gap-5">
                  {/* Account Information */}
                  <div>
                    <h4 className="mb-3 text-sm font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                      Doctor User Account
                    </h4>
                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          First Name <span className="text-red-600">*</span>
                        </label>
                        <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="e.g. Rajesh" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.firstName ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.firstName && <span className="text-red-600 text-xs">{formErrors.firstName}</span>}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Last Name <span className="text-red-600">*</span>
                        </label>
                        <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="e.g. Sharma" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.lastName ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.lastName && <span className="text-red-600 text-xs">{formErrors.lastName}</span>}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Email Address <span className="text-red-600">*</span>
                        </label>
                        <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="dr.rajesh@hospital.org" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.email ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.email && <span className="text-red-600 text-xs">{formErrors.email}</span>}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Contact Phone
                        </label>
                        <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+91-9876543210" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                      </div>

                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Custom Temporary Password (Optional)
                        </label>
                        <input type="password" name="password" value={formData.password} onChange={handleChange} placeholder="Leave blank to auto-generate secure 10-char password" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                        <span className="text-[11px] text-slate-500">
                          If blank, an encrypted password will be auto-generated and shown on the next screen.
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Clinical & Department Affiliation */}
                  <div>
                    <h4 className="mb-3 text-sm font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                      Clinical Profile & Affiliation
                    </h4>
                    <div className="grid grid-cols-2 gap-3.5">
                      {/* Department */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Hospital Department <span className="text-red-600">*</span>
                        </label>
                        <select name="departmentId" value={formData.departmentId} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm bg-white box-border" + " " + (formErrors.departmentId ? "border border-red-600" : "border border-slate-300")}>
                          <option value="">-- Select Active Department --</option>
                          {departments.map(dept => <option key={dept.id} value={dept.id}>
                              {dept.name} ({dept.code})
                            </option>)}
                        </select>
                        {formErrors.departmentId && <span className="text-red-600 text-xs">{formErrors.departmentId}</span>}
                      </div>

                      {/* Designation */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Clinical Designation
                        </label>
                        <select name="designationId" value={formData.designationId} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm bg-white box-border">
                          <option value="">-- Select Designation (Optional) --</option>
                          {designations.map(des => <option key={des.id} value={des.id}>
                              {des.title} ({des.code})
                            </option>)}
                        </select>
                      </div>

                      {/* Medical License */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Medical License Number <span className="text-red-600">*</span>
                        </label>
                        <input type="text" name="medicalLicenseNumber" value={formData.medicalLicenseNumber} onChange={handleChange} placeholder="e.g. MCI-2026-89421" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.medicalLicenseNumber ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.medicalLicenseNumber && <span className="text-red-600 text-xs">{formErrors.medicalLicenseNumber}</span>}
                      </div>

                      {/* Specialization */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Specialization <span className="text-red-600">*</span>
                        </label>
                        <input type="text" name="specialization" value={formData.specialization} onChange={handleChange} placeholder="e.g. Interventional Cardiology" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.specialization ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.specialization && <span className="text-red-600 text-xs">{formErrors.specialization}</span>}
                      </div>

                      {/* Qualification */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Medical Qualification <span className="text-red-600">*</span>
                        </label>
                        <input type="text" name="qualification" value={formData.qualification} onChange={handleChange} placeholder="e.g. MBBS, MD, DM" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.qualification ? "border border-red-600" : "border border-slate-300")} />
                        {formErrors.qualification && <span className="text-red-600 text-xs">{formErrors.qualification}</span>}
                      </div>

                      {/* Experience & Fee */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Experience (Yrs)
                          </label>
                          <input type="number" name="experienceYears" min="0" value={formData.experienceYears} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.experienceYears ? "border border-red-600" : "border border-slate-300")} />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            OPD Fee ($)
                          </label>
                          <input type="number" name="consultationFee" min="0" step="0.01" value={formData.consultationFee} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.consultationFee ? "border border-red-600" : "border border-slate-300")} />
                        </div>
                      </div>

                      {/* Biography */}
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Professional Biography & Practice Highlights
                        </label>
                        <textarea name="bio" rows={2} value={formData.bio} onChange={handleChange} placeholder="Brief clinical overview and doctor bio..." className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border font-sans resize-y" />
                      </div>
                    </div>
                  </div>
                </div>}
            </div>

            {/* Footer */}
            <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
              <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </LightButton>
              <LightButton variant="primary" onClick={handleSubmit} disabled={submitting || departments.length === 0}>
                {submitting ? 'Registering...' : 'Register Doctor'}
              </LightButton>
            </div>
          </form>}
      </div>
    </div>;
}