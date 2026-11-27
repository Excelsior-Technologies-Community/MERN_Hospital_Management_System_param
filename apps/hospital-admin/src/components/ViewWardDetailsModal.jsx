import React, { useState, useEffect } from 'react';
import { StatusBadge, AdmissionIcon, CloseIcon } from '@hms/shared-ui';
export default function ViewWardDetailsModal({
  isOpen,
  onClose,
  wardId,
  apiService,
  onOpenAddBed,
  onOpenEditBed,
  onRefreshParent
}) {
  const [ward, setWard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  useEffect(() => {
    if (isOpen && wardId) {
      loadWardDetails();
    }
  }, [isOpen, wardId]);
  async function loadWardDetails() {
    try {
      setLoading(true);
      setError('');
      setActionMessage('');
      const res = await apiService.getWardById(wardId);
      setWard(res.data);
    } catch (err) {
      console.error('Failed to load ward details:', err);
      setError(err.message || 'Failed to load ward details');
    } finally {
      setLoading(false);
    }
  }
  const handleDeleteBed = async bed => {
    if (!window.confirm(`Are you sure you want to delete Bed "${bed.bed_number}"?`)) {
      return;
    }
    try {
      setError('');
      await apiService.deleteBed(bed.id);
      setActionMessage(`Bed "${bed.bed_number}" deleted successfully.`);
      loadWardDetails();
      if (onRefreshParent) onRefreshParent();
    } catch (err) {
      console.error('Failed to delete bed:', err);
      setError(err.message || 'Failed to delete bed');
    }
  };
  const handleToggleBedMaintenance = async bed => {
    const newStatus = bed.status === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE';
    try {
      setError('');
      await apiService.updateBed(bed.id, {
        status: newStatus
      });
      setActionMessage(`Bed "${bed.bed_number}" status set to ${newStatus}.`);
      loadWardDetails();
      if (onRefreshParent) onRefreshParent();
    } catch (err) {
      console.error('Failed to toggle bed status:', err);
      setError(err.message || 'Failed to toggle status');
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-4 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-primary shadow-2xs">
              <AdmissionIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="m-0 text-base font-bold text-slate-900 leading-tight">
                  {ward?.name || 'Ward Details'}
                </h3>
                {ward && <StatusBadge status={ward.status} />}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Department: <strong>{ward?.department_name || 'N/A'}</strong> | Type: <strong>{ward?.ward_type}</strong> | Floor: <strong>{ward?.floor_number || 'N/A'}</strong>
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

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {error && <div className="py-3 px-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs mb-[18px]">
              ⚠️ {error}
            </div>}

          {actionMessage && <div className="py-3 px-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs mb-[18px]">
              ✓ {actionMessage}
            </div>}

          {loading ? <div className="text-center p-10 text-slate-500">
              Loading ward details and beds...
            </div> : ward ? <div>
              {/* Summary Stats Cards */}
              <div className="grid grid-cols-4 gap-3 mb-6">
                <div className="py-3 px-4 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">Configured Beds</div>
                  <div className="text-xl font-bold text-slate-900 mt-1">
                    {ward.beds?.length || 0} / {ward.total_beds}
                  </div>
                </div>

                <div className="py-3 px-4 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-xs text-emerald-800 font-medium">Available Beds</div>
                  <div className="text-xl font-bold text-emerald-700 mt-1">
                    {ward.beds?.filter(b => b.status === 'AVAILABLE').length || 0}
                  </div>
                </div>

                <div className="py-3 px-4 rounded-lg bg-blue-50 border border-blue-200">
                  <div className="text-xs text-accent font-medium">Occupied Beds</div>
                  <div className="text-xl font-bold text-blue-700 mt-1">
                    {ward.beds?.filter(b => b.status === 'OCCUPIED').length || 0}
                  </div>
                </div>

                <div className="py-3 px-4 rounded-lg bg-amber-100 border border-amber-200">
                  <div className="text-xs text-amber-800 font-medium">Maintenance</div>
                  <div className="text-xl font-bold text-amber-700 mt-1">
                    {ward.beds?.filter(b => b.status === 'MAINTENANCE').length || 0}
                  </div>
                </div>
              </div>

              {/* Beds Table Header with Add Bed button */}
              <div className="flex justify-between items-center mb-3.5">
                <h4 className="m-0 text-base font-semibold text-slate-800">
                  🛏️ Beds in this Ward ({ward.beds?.length || 0})
                </h4>
                <button onClick={() => onOpenAddBed(ward.id)} className="py-2 px-3.5 bg-primary text-white rounded-md border-0 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  ➕ Add Bed to this Ward
                </button>
              </div>

              {/* Beds List */}
              {ward.beds && ward.beds.length > 0 ? <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3.5">Bed Number</th>
                        <th className="py-2.5 px-3.5">Rate / Day</th>
                        <th className="py-2.5 px-3.5">Status</th>
                        <th className="py-2.5 px-3.5">Current Occupant</th>
                        <th className="py-2.5 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ward.beds.map(b => {
                  const isOccupied = b.status === 'OCCUPIED';
                  return <tr key={b.id} className="border-b border-slate-100">
                            <td className="py-3 px-3.5 font-semibold text-slate-900">
                              {b.bed_number}
                            </td>
                            <td className="py-3 px-3.5 text-slate-700">
                              ₹{Number(b.daily_charge).toFixed(2)}
                            </td>
                            <td className="py-3 px-3.5">
                              <StatusBadge status={b.status} />
                            </td>
                            <td className="py-3 px-3.5">
                              {isOccupied ? <div>
                                  <div className="font-semibold text-primary-700">
                                    {b.patient_name || 'Admitted Patient'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    UHID: {b.patient_uhid} | Adm #{b.admission_number}
                                  </div>
                                </div> : <span className="text-slate-400">— Vacant —</span>}
                            </td>
                            <td className="py-3 px-3.5 text-right">
                              <div className="inline-flex gap-1.5">
                                {!isOccupied && <button onClick={() => handleToggleBedMaintenance(b)} title={b.status === 'AVAILABLE' ? 'Set to Maintenance' : 'Set to Available'} className="py-1 px-2 text-[11px] rounded border border-slate-300 bg-white cursor-pointer text-slate-600">
                                    {b.status === 'AVAILABLE' ? '🔧 Maint' : '✓ Avail'}
                                  </button>}
                                <button onClick={() => onOpenEditBed(b)} title="Edit Bed" className="py-1 px-2 text-[11px] rounded border border-slate-300 bg-white cursor-pointer text-primary">
                                  ✏️ Edit
                                </button>
                                {!isOccupied && <button onClick={() => handleDeleteBed(b)} title="Delete Bed" className="py-1 px-2 text-[11px] rounded border border-red-300 bg-red-50 cursor-pointer text-red-700">
                                    🗑️
                                  </button>}
                              </div>
                            </td>
                          </tr>;
                })}
                    </tbody>
                  </table>
                </div> : <div className="p-[30px] text-center border border-dashed border-slate-300 rounded-lg text-slate-500">
                  <p className="m-0 text-sm">No beds configured in this ward yet.</p>
                  <button onClick={() => onOpenAddBed(ward.id)} className="mt-2.5 py-2 px-3.5 bg-primary text-white rounded-md border-0 text-xs cursor-pointer">
                    Add the first bed
                  </button>
                </div>}
            </div> : null}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 border-t border-slate-200 flex justify-end bg-slate-50">
          <button onClick={onClose} className="py-2 px-[18px] rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>;
}