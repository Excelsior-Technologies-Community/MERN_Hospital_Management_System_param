import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function UpdateLabStatusModal({
  isOpen,
  onClose,
  order,
  laboratoryApi,
  onStatusUpdated
}) {
  const [testStatus, setTestStatus] = useState(order?.test_status || 'SAMPLE_COLLECTED');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  if (!isOpen || !order) return null;
  const handleSubmit = async e => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await laboratoryApi.updateStatus(order.id, testStatus, notes.trim());
      if (onStatusUpdated) {
        onStatusUpdated();
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>🔄</span> Progress Test Investigation
            </h3>
            <p className="mt-[3px] text-xs text-slate-500">
              Order #{order.id} • {order.test_name}
            </p>
          </div>
          <button onClick={onClose} disabled={loading} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg p-3 text-xs">
              ⚠️ {error}
            </div>}

          {/* Target Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Investigation Status <span className="text-red-600">*</span>
            </label>
            <select value={testStatus} onChange={e => setTestStatus(e.target.value)} className="w-full py-2 px-3 border border-slate-300 rounded-md bg-white text-xs box-border">
              <option value="ORDERED">ORDERED (Awaiting Patient Sample)</option>
              <option value="SAMPLE_COLLECTED">SAMPLE_COLLECTED (Specimen in Lab)</option>
              <option value="PROCESSING">PROCESSING (Under Diagnostic Run)</option>
              <option value="CANCELLED">CANCELLED (Cancelled by Patient/Lab)</option>
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Workflow Remarks (Optional)
            </label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g., Blood drawn from right arm at 10:30 AM" className="w-full py-2 px-3 border border-slate-300 rounded-md text-xs box-border font-sans resize-y" />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-1">
            <LightButton variant="secondary" onClick={onClose} disabled={loading} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={loading}>
              {loading ? 'Updating...' : 'Update Status'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}