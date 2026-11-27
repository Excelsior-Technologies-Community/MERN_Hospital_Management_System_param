import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
export function AddStaffModal({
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
    staffType: 'RECEPTIONIST',
    employeeCode: '',
    password: ''
  });
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [staffTypes, setStaffTypes] = useState([]);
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
        staffType: 'RECEPTIONIST',
        employeeCode: '',
        password: ''
      });
      loadFormMeta();
    }
  }, [isOpen]);
  const loadFormMeta = async () => {
    try {
      setLoadingMeta(true);
      const meta = await apiService.getStaffMeta();
      setDepartments(meta.departments || []);
      setDesignations(meta.designations || []);
      setStaffTypes(meta.staffTypes || []);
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
  const handleDesignationChange = e => {
    const desigId = e.target.value;
    let inferredType = formData.staffType;
    if (desigId) {
      const selected = designations.find(d => String(d.id) === String(desigId));
      if (selected?.code) {
        const c = selected.code.toUpperCase();
        if (c.includes('NURSE')) inferredType = 'NURSE';else if (c.includes('PHARMACIST')) inferredType = 'PHARMACIST';else if (c.includes('LAB') || c.includes('TECH')) inferredType = 'LAB_TECHNICIAN';else if (c.includes('FRONT') || c.includes('RECEPT')) inferredType = 'RECEPTIONIST';else if (c.includes('BILLING') || c.includes('ACCOUNT')) inferredType = 'ACCOUNTANT';
      }
    }
    setFormData(prev => ({
      ...prev,
      designationId: desigId,
      staffType: inferredType
    }));
    if (formErrors.designationId) {
      setFormErrors(prev => ({
        ...prev,
        designationId: null
      }));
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
    if (!formData.staffType) errors.staffType = 'Staff role / type is required';
    if (formData.password && formData.password.trim().length < 8) {
      errors.password = 'Custom password must be at least 8 characters long';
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
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || undefined,
        departmentId: parseInt(formData.departmentId, 10),
        designationId: formData.designationId ? parseInt(formData.designationId, 10) : undefined,
        staffType: formData.staffType,
        employeeCode: formData.employeeCode.trim() || undefined,
        password: formData.password.trim() || undefined
      };
      const res = await apiService.createStaff(payload);
      setCreatedResult({
        staff: res.data.staff,
        temporaryPassword: res.data.temporaryPassword
      });
      if (onCreated) {
        onCreated(res.data.staff);
      }
    } catch (err) {
      console.error('Staff creation error:', err);
      setApiError(err.message || 'Failed to create staff account');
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
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-900 m-0">
              {createdResult ? 'Staff Account Created' : 'Add Hospital Staff Member'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {createdResult ? 'Hand over credentials to the staff member' : 'Provision a new operational staff profile with role-based access'}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {createdResult ? (/* Success & Temporary Password Display */
        <div className="flex flex-col gap-5">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                <div className="text-2xl">✅</div>
                <div>
                  <h4 className="m-0 text-sm font-semibold text-green-800">
                    Staff Member Added Successfully
                  </h4>
                  <p className="mt-1 text-xs text-green-700">
                    Account created for <strong>{createdResult.staff.full_name}</strong> (
                    {createdResult.staff.email}).
                  </p>
                </div>
              </div>

              {/* Temporary Credential Card */}
              <div className="bg-slate-50 border border-slate-300 rounded-lg p-5">
                <div className="text-xs font-semibold text-slate-600 mb-2">
                  Temporary Login Credentials
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 block">Email Address</label>
                    <div className="text-sm font-medium text-slate-900 mt-0.5">
                      {createdResult.staff.email}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 block">Employee Code</label>
                    <div className="text-sm font-semibold text-primary mt-0.5">
                      {createdResult.staff.employee_code}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 block">
                      Temporary Password
                    </label>
                    <div className="flex items-center gap-2 mt-1">
                      <input type="text" readOnly value={createdResult.temporaryPassword} className="flex-1 py-2.5 px-3.5 bg-white border border-slate-300 rounded-md font-mono text-sm font-semibold text-slate-900" />
                      <LightButton type="button" variant={copied ? 'success' : 'primary'} onClick={copyToClipboard}>
                        {copied ? '✓ Copied' : '📋 Copy'}
                      </LightButton>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 text-xs text-sky-800 bg-sky-50 border border-sky-200 py-2 px-3 rounded-md flex items-center gap-2">
                  <span>📧</span>
                  <span>
                    Login credentials and portal link have been emailed to <strong>{createdResult.staff.email}</strong>.
                  </span>
                </div>

                <div className="mt-3.5 text-xs text-amber-700 bg-amber-100 py-2.5 px-3 rounded-md flex items-center gap-2">
                  <span>⚠️</span>
                  <span>
                    Staff will be prompted to set a new password on their first login to the Staff Portal.
                  </span>
                </div>
              </div>
            </div>) : (/* Creation Form */
        <form id="add-staff-form" onSubmit={handleSubmit}>
              {apiError && <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-md text-xs mb-[18px]">
                  ⚠️ {apiError}
                </div>}

              {loadingMeta ? <div className="p-8 text-center text-slate-500 text-sm">
                  Loading hospital configuration options...
                </div> : <div className="flex flex-col gap-4">
                  {/* Name Fields */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        First Name <span className="text-red-500">*</span>
                      </label>
                      <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="e.g. Priya" className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.firstName ? "border-red-500" : "border-slate-300")} />
                      {formErrors.firstName && <span className="text-xs text-red-500 mt-1 block">
                          {formErrors.firstName}
                        </span>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Last Name <span className="text-red-500">*</span>
                      </label>
                      <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="e.g. Nair" className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.lastName ? "border-red-500" : "border-slate-300")} />
                      {formErrors.lastName && <span className="text-xs text-red-500 mt-1 block">
                          {formErrors.lastName}
                        </span>}
                    </div>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Work Email <span className="text-red-500">*</span>
                      </label>
                      <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="e.g. priya.nair@hospital.com" className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.email ? "border-red-500" : "border-slate-300")} />
                      {formErrors.email && <span className="text-xs text-red-500 mt-1 block">
                          {formErrors.email}
                        </span>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Phone Number
                      </label>
                      <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="e.g. +91 9876543210" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm outline-none box-border" />
                    </div>
                  </div>

                  {/* Department & Staff Role/Type */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Hospital Department <span className="text-red-500">*</span>
                      </label>
                      <select name="departmentId" value={formData.departmentId} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm bg-white outline-none box-border" + " " + (formErrors.departmentId ? "border-red-500" : "border-slate-300")}>
                        {departments.length === 0 ? <option value="">No active departments found</option> : departments.map(d => <option key={d.id} value={d.id}>
                              {d.name} ({d.code})
                            </option>)}
                      </select>
                      {formErrors.departmentId && <span className="text-xs text-red-500 mt-1 block">
                          {formErrors.departmentId}
                        </span>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Staff Role / Type <span className="text-red-500">*</span>
                      </label>
                      <select name="staffType" value={formData.staffType} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm bg-white outline-none box-border" + " " + (formErrors.staffType ? "border-red-500" : "border-slate-300")}>
                        {staffTypes.map(t => <option key={t.value} value={t.value}>
                            {t.label}
                          </option>)}
                      </select>
                      {formErrors.staffType && <span className="text-xs text-red-500 mt-1 block">
                          {formErrors.staffType}
                        </span>}
                    </div>
                  </div>

                  {/* Designation & Employee Code */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Designation Title
                      </label>
                      <select name="designationId" value={formData.designationId} onChange={handleDesignationChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none box-border">
                        <option value="">Select Designation (Optional)</option>
                        {designations.map(desig => <option key={desig.id} value={desig.id}>
                            {desig.title} ({desig.code})
                          </option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Employee Code
                      </label>
                      <input type="text" name="employeeCode" value={formData.employeeCode} onChange={handleChange} placeholder="e.g. EMP-101 (Auto-generated if empty)" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm outline-none box-border" />
                    </div>
                  </div>

                  {/* Optional Custom Password */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Initial Password (Optional)
                    </label>
                    <input type="password" name="password" value={formData.password} onChange={handleChange} placeholder="Leave blank for auto-generated temporary password" className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.password ? "border-red-500" : "border-slate-300")} />
                    {formErrors.password && <span className="text-xs text-red-500 mt-1 block">
                        {formErrors.password}
                      </span>}
                    <span className="text-xs text-slate-500 mt-1 block">
                      If omitted, a high-entropy temporary password will be automatically generated and displayed after creation.
                    </span>
                  </div>
                </div>}
            </form>)}
        </div>

        {/* Modal Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          {createdResult ? <LightButton variant="primary" onClick={onClose}>
              Done
            </LightButton> : <>
              <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </LightButton>
              <LightButton variant="primary" type="submit" form="add-staff-form" disabled={submitting || loadingMeta || departments.length === 0}>
                {submitting ? 'Creating Staff Account...' : 'Create Staff Account'}
              </LightButton>
            </>}
        </div>
      </div>
    </div>;
}