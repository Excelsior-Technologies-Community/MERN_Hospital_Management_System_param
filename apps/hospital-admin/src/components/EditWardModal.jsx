import React, { useState, useEffect } from 'react';
import { AdmissionIcon, CloseIcon } from '@hms/shared-ui';
export default function EditWardModal({
  isOpen,
  onClose,
  onSuccess,
  ward,
  apiService
}) {
  const [departments, setDepartments] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    hospitalDepartmentId: '',
    name: '',
    ward_type: 'GENERAL',
    floor_number: '',
    total_beds: 0,
    status: 'ACTIVE'
  });
  useEffect(() => {
    if (isOpen && ward) {
      setError('');
      setFormData({
        hospitalDepartmentId: ward.hospital_department_id || '',
        name: ward.name || '',
        ward_type: ward.ward_type || 'GENERAL',
        floor_number: ward.floor_number || '',
        total_beds: ward.total_beds || 0,
        status: ward.status || 'ACTIVE'
      });
      loadDepartments();
    }
  }, [isOpen, ward]);
  async function loadDepartments() {
    try {
      setLoadingDepts(true);
      const res = await apiService.getHospitalDepartments();
      const depts = res.data?.departments || res.data || [];
      setDepartments(depts);
    } catch (err) {
      console.error('Failed to load hospital departments:', err);
    } finally {
      setLoadingDepts(false);
    }
  }
  const handleChange = e => {
    const {
      name,
      value
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    if (!formData.name.trim()) {
      setError('Ward name cannot be empty');
      return;
    }
    try {
      setSubmitting(true);
      await apiService.updateWard(ward.id, {
        hospitalDepartmentId: parseInt(formData.hospitalDepartmentId, 10),
        name: formData.name.trim(),
        ward_type: formData.ward_type,
        floor_number: formData.floor_number.trim() || null,
        total_beds: parseInt(formData.total_beds, 10) || 0,
        status: formData.status
      });
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to update ward:', err);
      setError(err.message || 'Failed to update ward');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !ward) return null;
  const hasOccupiedBeds = (ward.occupied_beds_count || 0) > 0;
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-4 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-primary shadow-2xs">
              <AdmissionIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="m-0 text-base font-bold text-slate-900 leading-tight">
                Edit Ward: {ward.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Update department assignment, capacity, or operational status
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border-0 bg-transparent text-slate-400 hover:text-slate-600 p-1 cursor-pointer rounded-lg"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6">
          {error && <div className="py-3 px-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs mb-[18px]">
              ⚠️ {error}
            </div>}

          {hasOccupiedBeds && <div className="py-3 px-4 bg-amber-50 border border-amber-300 rounded-lg text-amber-800 text-xs mb-[18px]">
              ℹ️ <strong>Occupied Ward Notice:</strong> This ward currently has {ward.occupied_beds_count} patient(s) admitted. You cannot set the ward status to INACTIVE or MAINTENANCE while patients are occupying beds.
            </div>}

          {/* Department Selection */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <select
              name="hospitalDepartmentId"
              value={formData.hospitalDepartmentId}
              onChange={handleChange}
              disabled={loadingDepts}
              required
              className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {departments.map((d) => {
                const deptName =
                  d.display_name ||
                  d.global_name ||
                  d.custom_name ||
                  d.name ||
                  d.department_name ||
                  `Department #${d.id}`;
                const deptCode = d.global_code || d.code || '';
                return (
                  <option key={d.id} value={d.id}>
                    {deptName} {deptCode ? `(${deptCode})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Ward Name */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Ward Name / Identifier <span className="text-red-500">*</span>
            </label>
            <input type="text" name="name" value={formData.name} onChange={handleChange} required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            {/* Ward Type */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Ward Type
              </label>
              <select name="ward_type" value={formData.ward_type} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="GENERAL">General Ward</option>
                <option value="SEMI_PRIVATE">Semi-Private Ward</option>
                <option value="PRIVATE">Private Room / Ward</option>
                <option value="ICU">Intensive Care Unit (ICU)</option>
                <option value="CCU">Coronary Care Unit (CCU)</option>
                <option value="NICU">Neonatal ICU (NICU)</option>
                <option value="EMERGENCY">Emergency / Observation</option>
              </select>
            </div>

            {/* Floor Number */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Floor / Wing Location
              </label>
              <input type="text" name="floor_number" value={formData.floor_number} onChange={handleChange} placeholder="e.g. 2nd Floor, Wing B" className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* Total Planned Beds */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Planned Total Beds
              </label>
              <input type="number" name="total_beds" min="0" max="500" value={formData.total_beds} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Status
              </label>
              <select name="status" value={formData.status} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="ACTIVE">ACTIVE</option>
                <option value="MAINTENANCE" disabled={hasOccupiedBeds}>
                  MAINTENANCE {hasOccupiedBeds ? '(Blocked - Beds Occupied)' : ''}
                </option>
                <option value="INACTIVE" disabled={hasOccupiedBeds}>
                  INACTIVE {hasOccupiedBeds ? '(Blocked - Beds Occupied)' : ''}
                </option>
              </select>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={submitting} className="py-2.5 px-[18px] rounded-lg border border-slate-300 bg-white text-slate-600 text-sm font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={"py-2.5 px-5 rounded-lg border-0 bg-primary text-white text-sm font-semibold cursor-pointer" + " " + (submitting ? "opacity-70" : "opacity-100")}>
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}