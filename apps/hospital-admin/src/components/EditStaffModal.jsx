import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export function EditStaffModal({
  isOpen,
  onClose,
  staff,
  onUpdated,
  apiService
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    departmentId: '',
    designationId: '',
    staffType: 'RECEPTIONIST',
    employeeCode: '',
    status: 'ACTIVE'
  });
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [staffTypes, setStaffTypes] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  useEffect(() => {
    if (isOpen && staff) {
      setApiError(null);
      setFormErrors({});
      setFormData({
        firstName: staff.first_name || '',
        lastName: staff.last_name || '',
        phone: staff.phone || '',
        departmentId: staff.hospital_department_id || '',
        designationId: staff.global_designation_id || '',
        staffType: staff.staff_type || 'RECEPTIONIST',
        employeeCode: staff.employee_code || '',
        status: staff.account_status || 'ACTIVE'
      });
      loadFormMeta();
    }
  }, [isOpen, staff]);
  const loadFormMeta = async () => {
    try {
      const meta = await apiService.getStaffMeta();
      setDepartments(meta.departments || []);
      setDesignations(meta.designations || []);
      setStaffTypes(meta.staffTypes || []);
    } catch (err) {
      console.error('Failed to load form meta:', err);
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
    if (!formData.departmentId) errors.departmentId = 'Department is required';
    if (!formData.staffType) errors.staffType = 'Staff role / type is required';
    if (!formData.employeeCode.trim()) errors.employeeCode = 'Employee code is required';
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
        phone: formData.phone.trim() || undefined,
        departmentId: parseInt(formData.departmentId, 10),
        designationId: formData.designationId ? parseInt(formData.designationId, 10) : null,
        staffType: formData.staffType,
        employeeCode: formData.employeeCode.trim(),
        status: formData.status
      };
      const res = await apiService.updateStaff(staff.id, payload);
      if (onUpdated) {
        onUpdated(res.data);
      }
      onClose();
    } catch (err) {
      console.error('Update staff error:', err);
      setApiError(err.message || 'Failed to update staff member');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !staff) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-900 m-0">
              Edit Staff Member
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Update profile and employment details for <strong>{staff.full_name}</strong>
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          <form id="edit-staff-form" onSubmit={handleSubmit}>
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
                  <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.firstName ? "border-red-500" : "border-slate-300")} />
                  {formErrors.firstName && <span className="text-xs text-red-500 mt-1 block">
                      {formErrors.firstName}
                    </span>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.lastName ? "border-red-500" : "border-slate-300")} />
                  {formErrors.lastName && <span className="text-xs text-red-500 mt-1 block">
                      {formErrors.lastName}
                    </span>}
                </div>
              </div>

              {/* Readonly Email & Editable Phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Work Email (Locked)
                  </label>
                  <input type="email" disabled value={staff.email} className="w-full py-[9px] px-3 bg-slate-100 border border-slate-300 rounded-md text-sm text-slate-500 cursor-not-allowed box-border" />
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
                    {departments.map(d => <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>)}
                  </select>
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
                    Employee Code <span className="text-red-500">*</span>
                  </label>
                  <input type="text" name="employeeCode" value={formData.employeeCode} onChange={handleChange} className={"w-full py-[9px] px-3 border rounded-md text-sm outline-none box-border" + " " + (formErrors.employeeCode ? "border-red-500" : "border-slate-300")} />
                  {formErrors.employeeCode && <span className="text-xs text-red-500 mt-1 block">
                      {formErrors.employeeCode}
                    </span>}
                </div>
              </div>

              {/* Account Status */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Account Status
                </label>
                <select name="status" value={formData.status} onChange={handleChange} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white outline-none box-border">
                  <option value="ACTIVE">ACTIVE (Authorized to log in)</option>
                  <option value="INACTIVE">INACTIVE (Access Suspended)</option>
                </select>
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </LightButton>
          <LightButton variant="primary" type="submit" form="edit-staff-form" disabled={submitting}>
            {submitting ? 'Saving Changes...' : 'Save Profile Changes'}
          </LightButton>
        </div>
      </div>
    </div>;
}