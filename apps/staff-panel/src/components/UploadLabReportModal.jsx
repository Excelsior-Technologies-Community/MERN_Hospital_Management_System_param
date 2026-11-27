import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function UploadLabReportModal({
  isOpen,
  onClose,
  order,
  laboratoryApi,
  onReportUploaded
}) {
  const [file, setFile] = useState(null);
  const [conclusion, setConclusion] = useState('');
  const [resultStatus, setResultStatus] = useState('NORMAL');
  const [sampleCollectedAt, setSampleCollectedAt] = useState(new Date().toISOString().slice(0, 16));
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  if (!isOpen || !order) return null;
  const handleFileChange = e => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) {
      setFile(null);
      return;
    }
    const maxBytes = 10 * 1024 * 1024; // 10MB
    if (selectedFile.size > maxBytes) {
      setError('File size exceeds the 10MB limit. Please upload a smaller file.');
      e.target.value = '';
      setFile(null);
      return;
    }
    const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg'];
    const fileName = selectedFile.name.toLowerCase();
    const hasValidExt = allowedExtensions.some(ext => fileName.endsWith(ext));
    if (!hasValidExt) {
      setError('Invalid file type. Allowed formats: PDF, PNG, JPG, JPEG.');
      e.target.value = '';
      setFile(null);
      return;
    }
    setError(null);
    setFile(selectedFile);
  };
  const handleSubmit = async e => {
    e.preventDefault();
    if (!file) {
      setError('Please select a valid report document (PDF, PNG, JPG).');
      return;
    }
    if (!conclusion.trim()) {
      setError('Diagnostic conclusion / summary findings are required.');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const formData = new FormData();
      formData.append('patientLabTestId', order.id);
      formData.append('file', file);
      formData.append('conclusion', conclusion.trim());
      formData.append('resultStatus', resultStatus);
      if (sampleCollectedAt) {
        formData.append('sampleCollectedAt', sampleCollectedAt);
      }
      if (notes.trim()) {
        formData.append('notes', notes.trim());
      }
      await laboratoryApi.uploadReport(formData);
      if (onReportUploaded) {
        onReportUploaded();
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>🔬</span> Upload Official Diagnostic Report
            </h3>
            <p className="mt-[3px] text-xs text-slate-500">
              Order #{order.id} • {order.test_name} ({order.test_code})
            </p>
          </div>
          <button onClick={onClose} disabled={loading} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-4">
          {error && <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg p-3 text-xs">
              ⚠️ {error}
            </div>}

          {/* Test Order Context Card */}
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-500">Patient:</span>{' '}
                <strong className="text-slate-900">{order.patient_name}</strong>
              </div>
              <div>
                <span className="text-slate-500">UHID:</span>{' '}
                <strong className="font-mono text-primary">{order.uhid}</strong>
              </div>
              <div>
                <span className="text-slate-500">Test Category:</span>{' '}
                <span className="text-slate-700 font-semibold">{order.category}</span>
              </div>
              <div>
                <span className="text-slate-500">Sample Type:</span>{' '}
                <span className="text-slate-700 font-semibold">{order.sample_type || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Report Document File Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Document / Report File <span className="text-red-600">*</span>
            </label>
            <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={handleFileChange} required className="w-full py-2 px-3 border border-dashed border-slate-300 rounded-md bg-slate-50 text-xs box-border cursor-pointer" />
            <div className="flex justify-between text-[11px] text-slate-500 mt-1">
              <span>Allowed formats: PDF, PNG, JPG, JPEG</span>
              <span>Maximum size: 10MB</span>
            </div>
          </div>

          {/* Diagnostic Findings / Conclusion */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Findings / Diagnostic Conclusion <span className="text-red-600">*</span>
            </label>
            <textarea rows={3} value={conclusion} onChange={e => setConclusion(e.target.value)} placeholder="Enter verified test observations, key findings, and final diagnostic conclusion..." required className="w-full py-2.5 px-3 border border-slate-300 rounded-md text-xs font-sans box-border resize-y" />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {/* Result Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Result Interpretation <span className="text-red-600">*</span>
              </label>
              <select value={resultStatus} onChange={e => setResultStatus(e.target.value)} className="w-full py-2 px-3 border border-slate-300 rounded-md bg-white text-xs box-border">
                <option value="NORMAL">Normal (Within Reference Range)</option>
                <option value="ABNORMAL">Abnormal (Out of Range)</option>
                <option value="CRITICAL">Critical (Immediate Attention)</option>
                <option value="INCONCLUSIVE">Inconclusive / Repeat Needed</option>
              </select>
            </div>

            {/* Sample Collected Date/Time */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Sample Collection Time
              </label>
              <input type="datetime-local" value={sampleCollectedAt} onChange={e => setSampleCollectedAt(e.target.value)} className="w-full py-2 px-3 border border-slate-300 rounded-md bg-white text-xs box-border" />
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Technician Notes / Remarks (Optional)
            </label>
            <input type="text" value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g., Fasting verified, specimen clear, tested on analyzer #3" className="w-full py-2 px-3 border border-slate-300 rounded-md text-xs box-border" />
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-2">
            <LightButton variant="secondary" onClick={onClose} disabled={loading} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={loading}>
              {loading ? 'Uploading & Verifying...' : '📤 Submit & Finalize Report'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}