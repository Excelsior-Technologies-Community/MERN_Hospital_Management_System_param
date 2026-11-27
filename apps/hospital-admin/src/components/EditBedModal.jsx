import React, { useState, useEffect } from 'react';
import { BedIcon, CloseIcon } from '@hms/shared-ui';
export default function EditBedModal({
  isOpen,
  onClose,
  onSuccess,
  bed,
  wards = [],
  apiService
}) {
  const [formData, setFormData] = useState({
    wardId: '',
    bedNumber: '',
    dailyCharge: '0.00',
    status: 'AVAILABLE'
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen && bed) {
      setError('');
      setFormData({
        wardId: bed.ward_id || '',
        bedNumber: bed.bed_number || '',
        dailyCharge: String(bed.daily_charge || '0.00'),
        status: bed.status || 'AVAILABLE'
      });
    }
  }, [isOpen, bed]);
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
    if (!formData.bedNumber.trim()) {
      setError('Bed number cannot be empty');
      return;
    }
    try {
      setSubmitting(true);
      await apiService.updateBed(bed.id, {
        wardId: parseInt(formData.wardId, 10),
        bedNumber: formData.bedNumber.trim(),
        dailyCharge: parseFloat(formData.dailyCharge) || 0.00,
        status: formData.status
      });
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to update bed:', err);
      setError(err.message || 'Failed to update bed');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !bed) return null;
  const isOccupied = bed.status === 'OCCUPIED';
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-4 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-primary shadow-2xs">
              <BedIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="m-0 text-base font-bold text-slate-900 leading-tight">
                Edit Bed: {bed.bed_number}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Ward: {bed.ward_name || `Ward #${bed.ward_id}`}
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

          {isOccupied && <div className="py-3 px-4 bg-blue-50 border border-blue-200 rounded-lg text-accent text-xs mb-[18px]">
              🔒 <strong>Occupied Bed:</strong> Currently allocated to{' '}
              <strong>{bed.occupant_name || 'Patient'}</strong> (UHID: {bed.occupant_uhid || 'N/A'}).
              Status and ward cannot be altered while patient is admitted. To free this bed, discharge or transfer the patient.
            </div>}

          {/* Ward Selector */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Hospital Ward
            </label>
            <select name="wardId" value={formData.wardId} onChange={handleChange} disabled={isOccupied} required className={"w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm" + " " + (isOccupied ? "bg-slate-100" : "bg-white")}>
              {wards.map(w => <option key={w.id} value={w.id}>
                  {w.name} ({w.ward_type} - {w.department_name || 'Dept'})
                </option>)}
            </select>
          </div>

          {/* Bed Number */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Bed Identifier / Number <span className="text-red-500">*</span>
            </label>
            <input type="text" name="bedNumber" value={formData.bedNumber} onChange={handleChange} required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* Daily Charge */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Daily Rate (₹ / day)
              </label>
              <input type="number" name="dailyCharge" min="0" step="0.01" value={formData.dailyCharge} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Status
              </label>
              <select name="status" value={formData.status} onChange={handleChange} disabled={isOccupied} className={"w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm" + " " + (isOccupied ? "bg-slate-100" : "bg-white")}>
                {isOccupied ? <option value="OCCUPIED">OCCUPIED (Active Inpatient)</option> : <>
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="MAINTENANCE">MAINTENANCE (Repair / Sanitization)</option>
                  </>}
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