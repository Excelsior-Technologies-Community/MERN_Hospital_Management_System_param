import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
export function AssignAdminModal({
  isOpen,
  onClose,
  hospital,
  onAssigned,
  apiService
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [createdAdminResult, setCreatedAdminResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const resetState = () => {
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: ''
    });
    setFormErrors({});
    setApiError(null);
    setCreatedAdminResult(null);
    setCopied(false);
  };
  const handleClose = () => {
    resetState();
    onClose();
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
      errors.email = 'Email is required';
    } else if (!isValidEmail(formData.email)) {
      errors.email = 'Invalid email address format';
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
      const res = await apiService.assignHospitalAdmin(hospital.id, {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || undefined,
        password: formData.password.trim() || undefined
      });
      setCreatedAdminResult(res.data);
      if (onAssigned) onAssigned(res.data);
    } catch (err) {
      setApiError(err.message || 'Failed to provision hospital admin');
    } finally {
      setSubmitting(false);
    }
  };
  const handleCopyPassword = () => {
    if (createdAdminResult?.temporaryPassword) {
      navigator.clipboard.writeText(createdAdminResult.temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };
  if (!isOpen || !hospital) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg flex flex-col shadow-2xl overflow-hidden border border-slate-200 font-sans">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Assign Hospital Administrator
            </h3>
            <p className="m-0 mt-0.5 text-xs text-slate-500">
              Target Tenant: <strong className="text-primary">{hospital.name}</strong> ({hospital.code})
            </p>
          </div>
          <button onClick={handleClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1 leading-none">
            ×
          </button>
        </div>

        {/* If Admin was successfully created, show credentials confirmation screen */}
        {createdAdminResult ? <div className="p-6">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-5 flex gap-3">
              <div className="text-emerald-600 text-xl font-bold">✓</div>
              <div>
                <h4 className="mb-1 text-sm font-semibold text-emerald-800">
                  Hospital Admin Account Created!
                </h4>
                <p className="m-0 text-xs text-emerald-700">
                  The user account has been successfully provisioned and bound to{' '}
                  <strong>{hospital.name}</strong>.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-5">
              <div className="mb-3">
                <span className="text-xs text-slate-500 block uppercase">
                  Administrator
                </span>
                <strong className="text-sm text-slate-900">
                  {createdAdminResult.user.first_name} {createdAdminResult.user.last_name}
                </strong>
              </div>

              <div className="mb-3.5">
                <span className="text-xs text-slate-500 block uppercase">
                  Login Email
                </span>
                <strong className="text-sm text-slate-900">
                  {createdAdminResult.user.email}
                </strong>
              </div>

              <div>
                <span className="text-xs text-slate-500 block uppercase mb-1">
                  Temporary Password
                </span>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white py-2 px-3 rounded-md border border-slate-300 font-mono text-sm text-slate-900 font-bold tracking-wider">
                    {createdAdminResult.temporaryPassword}
                  </code>
                  <LightButton variant="secondary" onClick={handleCopyPassword} className="whitespace-nowrap">
                    {copied ? 'Copied!' : 'Copy Password'}
                  </LightButton>
                </div>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-md py-3 px-3.5 text-xs text-amber-800 mb-6">
              <strong>Security Policy:</strong> This temporary password has been hashed with bcrypt.
              The administrator will be prompted to change it immediately upon their first login to the Hospital Admin Panel (Port 3002).
            </div>

            <div className="flex justify-end">
              <LightButton variant="primary" onClick={handleClose}>
                Done & Return to Listing
              </LightButton>
            </div>
          </div> : (/* Account Provisioning Form */
      <form onSubmit={handleSubmit}>
            <div className="p-6">
              {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-[18px]">
                  <strong>Error:</strong> {apiError}
                </div>}

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    First Name <span className="text-red-600">*</span>
                  </label>
                  <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="e.g. John" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.firstName ? "border border-red-600" : "border border-slate-300")} />
                  {formErrors.firstName && <span className="text-red-600 text-xs">{formErrors.firstName}</span>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Last Name <span className="text-red-600">*</span>
                  </label>
                  <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="e.g. Smith" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.lastName ? "border border-red-600" : "border border-slate-300")} />
                  {formErrors.lastName && <span className="text-red-600 text-xs">{formErrors.lastName}</span>}
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Admin Email Address <span className="text-red-600">*</span>
                  </label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="admin@metrohospital.org" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.email ? "border border-red-600" : "border border-slate-300")} />
                  {formErrors.email && <span className="text-red-600 text-xs">{formErrors.email}</span>}
                  <span className="text-[11px] text-slate-500">
                    Used for logging into the Hospital Admin Portal (Port 3002). Must be unique.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mobile Number
                  </label>
                  <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+91-9876543210" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Custom Temporary Password
                  </label>
                  <input type="password" name="password" value={formData.password} onChange={handleChange} placeholder="Leave blank to auto-generate" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                  <span className="text-[11px] text-slate-500">
                    If left blank, a secure 10-char password will be generated.
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
              <LightButton variant="secondary" onClick={handleClose} disabled={submitting}>
                Cancel
              </LightButton>
              <LightButton variant="primary" onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'Provisioning Account...' : 'Provision Admin Account'}
              </LightButton>
            </div>
          </form>)}
      </div>
    </div>;
}