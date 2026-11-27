import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export function EditDoctorModal({
  isOpen,
  onClose,
  doctor,
  onUpdated,
  apiService
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    departmentId: '',
    designationId: '',
    medicalLicenseNumber: '',
    specialization: '',
    qualification: '',
    experienceYears: '0',
    consultationFee: '0',
    bio: '',
    availabilityStatus: 'AVAILABLE'
  });
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  useEffect(() => {
    if (isOpen && doctor) {
      setApiError(null);
      setFormErrors({});
      setFormData({
        firstName: doctor.first_name || '',
        lastName: doctor.last_name || '',
        phone: doctor.phone || '',
        departmentId: doctor.hospital_department_id || '',
        designationId: doctor.global_designation_id || '',
        medicalLicenseNumber: doctor.medical_license_number || '',
        specialization: doctor.specialization || '',
        qualification: doctor.qualification || '',
        experienceYears: doctor.experience_years !== undefined ? String(doctor.experience_years) : '0',
        consultationFee: doctor.consultation_fee !== undefined ? String(doctor.consultation_fee) : '0',
        bio: doctor.bio || '',
        availabilityStatus: doctor.availability_status || 'AVAILABLE'
      });
      loadFormMeta();
    }
  }, [isOpen, doctor]);
  const loadFormMeta = async () => {
    try {
      const meta = await apiService.getDoctorMeta();
      setDepartments(meta.departments || []);
      setDesignations(meta.designations || []);
    } catch (err) {
      console.error('Failed to load form meta:', err);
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
      const res = await apiService.updateDoctor(doctor.id, {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formData.phone.trim() || undefined,
        departmentId: parseInt(formData.departmentId, 10),
        designationId: formData.designationId ? parseInt(formData.designationId, 10) : undefined,
        medicalLicenseNumber: formData.medicalLicenseNumber.trim(),
        specialization: formData.specialization.trim(),
        qualification: formData.qualification.trim(),
        experienceYears: parseInt(formData.experienceYears, 10) || 0,
        consultationFee: parseFloat(formData.consultationFee) || 0.0,
        bio: formData.bio.trim() || undefined,
        availabilityStatus: formData.availabilityStatus
      });
      onUpdated(res.data);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to update doctor profile');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !doctor) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Edit Doctor: Dr. {doctor.full_name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Update clinical profile, department assignment, and practice details
            </p>
          </div>
          <button onClick={onClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 leading-none py-1 px-2">
            ×
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto flex-1">
            {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-[18px]">
                <strong>Error:</strong> {apiError}
              </div>}

            <div className="flex flex-col gap-5">
              {/* Personal & Account */}
              <div>
                <h4 className="mb-3 text-sm font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                  Account Information
                </h4>
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      First Name <span className="text-red-600">*</span>
                    </label>
                    <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.firstName ? "border border-red-600" : "border border-slate-300")} />
                    {formErrors.firstName && <span className="text-red-600 text-xs">{formErrors.firstName}</span>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Last Name <span className="text-red-600">*</span>
                    </label>
                    <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.lastName ? "border border-red-600" : "border border-slate-300")} />
                    {formErrors.lastName && <span className="text-red-600 text-xs">{formErrors.lastName}</span>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                      Email Address (Login ID)
                    </label>
                    <input type="email" value={doctor.email} disabled className="w-full py-2 px-3 rounded-md border border-slate-200 text-sm bg-slate-100 text-slate-500 box-border cursor-not-allowed" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Contact Phone
                    </label>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                  </div>
                </div>
              </div>

              {/* Professional Details */}
              <div>
                <h4 className="mb-3 text-sm font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                  Professional Profile & Department
                </h4>
                <div className="grid grid-cols-2 gap-3.5">
                  {/* Department */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Hospital Department <span className="text-red-600">*</span>
                    </label>
                    <select name="departmentId" value={formData.departmentId} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm bg-white box-border" + " " + (formErrors.departmentId ? "border border-red-600" : "border border-slate-300")}>
                      {departments.map(dept => <option key={dept.id} value={dept.id}>
                          {dept.name} ({dept.code})
                        </option>)}
                    </select>
                  </div>

                  {/* Designation */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Clinical Designation
                    </label>
                    <select name="designationId" value={formData.designationId} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm bg-white box-border">
                      <option value="">-- No Designation Specified --</option>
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
                    <input type="text" name="medicalLicenseNumber" value={formData.medicalLicenseNumber} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.medicalLicenseNumber ? "border border-red-600" : "border border-slate-300")} />
                    {formErrors.medicalLicenseNumber && <span className="text-red-600 text-xs">{formErrors.medicalLicenseNumber}</span>}
                  </div>

                  {/* Specialization */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Specialization <span className="text-red-600">*</span>
                    </label>
                    <input type="text" name="specialization" value={formData.specialization} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.specialization ? "border border-red-600" : "border border-slate-300")} />
                    {formErrors.specialization && <span className="text-red-600 text-xs">{formErrors.specialization}</span>}
                  </div>

                  {/* Qualification */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Qualification <span className="text-red-600">*</span>
                    </label>
                    <input type="text" name="qualification" value={formData.qualification} onChange={handleChange} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.qualification ? "border border-red-600" : "border border-slate-300")} />
                    {formErrors.qualification && <span className="text-red-600 text-xs">{formErrors.qualification}</span>}
                  </div>

                  {/* Availability Status */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Clinical Availability Status
                    </label>
                    <select name="availabilityStatus" value={formData.availabilityStatus} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm bg-white box-border">
                      <option value="AVAILABLE">AVAILABLE (On Duty)</option>
                      <option value="BUSY">BUSY (In Consultation / Surgery)</option>
                      <option value="ON_LEAVE">ON_LEAVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>

                  {/* Experience & Fee */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Experience (Yrs)
                      </label>
                      <input type="number" name="experienceYears" min="0" value={formData.experienceYears} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Consultation Fee ($)
                      </label>
                      <input type="number" name="consultationFee" min="0" step="0.01" value={formData.consultationFee} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
                    </div>
                  </div>

                  {/* Bio */}
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Professional Biography
                    </label>
                    <textarea name="bio" rows={2} value={formData.bio} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border font-sans resize-y" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
            <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </LightButton>
            <LightButton variant="primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Doctor Profile'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}