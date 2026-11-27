import React, { useState, useEffect } from 'react';
import { createStaffWardBedApiService } from '../api/wardBedApi.js';
export default function StaffAllocateBedModal({
  isOpen,
  onClose,
  onSuccess,
  admission,
  apiUrl,
  token
}) {
  const [wards, setWards] = useState([]);
  const [beds, setBeds] = useState([]);
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const apiService = createStaffWardBedApiService(apiUrl, token);
  useEffect(() => {
    if (isOpen && admission) {
      setError('');
      setNotes('');
      setSelectedBedId('');
      loadWards();
    }
  }, [isOpen, admission]);
  async function loadWards() {
    try {
      setLoading(true);
      const res = await apiService.getWards({
        status: 'ACTIVE',
        limit: 100
      });
      const wardList = res.data?.wards || [];
      setWards(wardList);
      if (wardList.length > 0) {
        setSelectedWardId(wardList[0].id);
        loadBeds(wardList[0].id);
      }
    } catch (err) {
      console.error('Failed to load wards:', err);
      setError(err.message || 'Failed to load hospital wards');
    } finally {
      setLoading(false);
    }
  }
  async function loadBeds(wardId) {
    try {
      const res = await apiService.getBeds({
        wardId,
        status: 'AVAILABLE',
        limit: 100
      });
      setBeds(res.data?.beds || []);
      if (res.data?.beds?.length > 0) {
        setSelectedBedId(res.data.beds[0].id);
      } else {
        setSelectedBedId('');
      }
    } catch (err) {
      console.error('Failed to load beds:', err);
      setError(err.message || 'Failed to load available beds');
    }
  }
  const handleWardChange = e => {
    const wardId = e.target.value;
    setSelectedWardId(wardId);
    loadBeds(wardId);
  };
  const handleSubmit = async e => {
    e.preventDefault();
    if (!selectedBedId) {
      setError('Please select an available bed to allocate');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await apiService.allocateBed({
        admissionId: admission.id,
        bedId: parseInt(selectedBedId, 10),
        notes: notes.trim() || undefined
      });
      onSuccess(`Bed successfully allocated to admission #${admission.admission_number}`);
      onClose();
    } catch (err) {
      console.error('Failed to allocate bed:', err);
      setError(err.message || 'Failed to allocate bed');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !admission) return null;
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🛏️ Allocate Bed to Patient
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Admission #{admission.admission_number} • {admission.patient_name}
            </p>
          </div>
          <button onClick={onClose} className="border-0 bg-transparent text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6">
          {error && <div className="py-3 px-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs mb-[18px]">
              ⚠️ {error}
            </div>}

          {/* Patient Details Card */}
          <div className="py-3 px-4 bg-sky-50 border border-sky-200 rounded-lg text-xs mb-[18px]">
            <div className="font-bold text-primary-700">{admission.patient_name}</div>
            <div className="text-primary text-xs mt-0.5">
              UHID: <strong>{admission.patient_uhid}</strong> | Diagnosis: {admission.provisional_diagnosis || 'N/A'}
            </div>
          </div>

          {/* Ward Select */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Ward <span className="text-red-500">*</span>
            </label>
            <select value={selectedWardId} onChange={handleWardChange} disabled={loading} required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white">
              {wards.map(w => <option key={w.id} value={w.id}>
                  {w.name} ({w.ward_type} • {w.department_name || 'Dept'})
                </option>)}
            </select>
          </div>

          {/* Bed Select */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Available Bed <span className="text-red-500">*</span>
            </label>
            <select value={selectedBedId} onChange={e => setSelectedBedId(e.target.value)} required className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm bg-white">
              {beds.length === 0 ? <option value="">No available beds in this ward</option> : beds.map(b => <option key={b.id} value={b.id}>
                    Bed #{b.bed_number} — ₹{Number(b.daily_charge).toFixed(2)}/day
                  </option>)}
            </select>
          </div>

          {/* Notes */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Allocation Notes (Optional)
            </label>
            <input type="text" value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Window side requested, special nursing care" className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-sm box-border" />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={submitting} className="py-2.5 px-[18px] rounded-lg border border-slate-300 bg-white text-slate-600 text-sm font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting || !selectedBedId} className={"py-2.5 px-5 rounded-lg border-0 bg-primary text-white text-sm font-semibold cursor-pointer" + " " + (submitting || !selectedBedId ? "opacity-60" : "opacity-100")}>
              {submitting ? 'Allocating...' : 'Allocate Bed'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}