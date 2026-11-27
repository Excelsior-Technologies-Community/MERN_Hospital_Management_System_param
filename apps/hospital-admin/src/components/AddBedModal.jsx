import React, { useState, useEffect } from 'react';
import { BedIcon, CloseIcon } from '@hms/shared-ui';
export default function AddBedModal({
  isOpen,
  onClose,
  onSuccess,
  initialWardId,
  wards = [],
  apiService
}) {
  const [formData, setFormData] = useState({
    wardId: '',
    bedNumber: '',
    dailyCharge: '1000.00',
    status: 'AVAILABLE'
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen) {
      setError('');
      setFormData({
        wardId: initialWardId || (wards.length > 0 ? wards[0].id : ''),
        bedNumber: '',
        dailyCharge: '1000.00',
        status: 'AVAILABLE'
      });
    }
  }, [isOpen, initialWardId, wards]);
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
    if (!formData.wardId) {
      setError('Please select a target ward');
      return;
    }
    if (!formData.bedNumber.trim()) {
      setError('Bed number is required (e.g. BED-101, ICU-02)');
      return;
    }
    try {
      setSubmitting(true);
      await apiService.createBed({
        wardId: parseInt(formData.wardId, 10),
        bedNumber: formData.bedNumber.trim(),
        dailyCharge: parseFloat(formData.dailyCharge) || 0.00,
        status: formData.status
      });
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to create bed:', err);
      setError(err.message || 'Failed to create bed');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen) return null;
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
                Add New Bed
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Create an inpatient bed within a hospital ward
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

          {/* Ward Selector */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Hospital Ward <span className="text-red-500">*</span>
            </label>
            <select name="wardId" value={formData.wardId} onChange={handleChange} disabled={Boolean(initialWardId)} required className={"w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm" + " " + (initialWardId ? "bg-slate-100" : "bg-white")}>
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
            <input type="text" name="bedNumber" value={formData.bedNumber} onChange={handleChange} placeholder="e.g. BED-101, ICU-03, GEN-M01" required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* Daily Charge */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Daily Rate (₹ / day)
              </label>
              <input type="number" name="dailyCharge" min="0" step="0.01" value={formData.dailyCharge} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
            </div>

            {/* Initial Status */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Initial Status
              </label>
              <select name="status" value={formData.status} onChange={handleChange} className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
              </select>
            </div>
          </div>

          <div className="py-2.5 px-3.5 bg-sky-50 rounded-md text-xs text-primary-700 mb-5">
            ℹ️ <em>Occupied</em> status is automatically assigned when a patient is allocated to this bed during admission or transfer.
          </div>

          {/* Footer Buttons */}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={submitting} className="py-2.5 px-[18px] rounded-lg border border-slate-300 bg-white text-slate-600 text-sm font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={"py-2.5 px-5 rounded-lg border-0 bg-primary text-white text-sm font-semibold cursor-pointer" + " " + (submitting ? "opacity-70" : "opacity-100")}>
              {submitting ? 'Adding...' : 'Add Bed'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}