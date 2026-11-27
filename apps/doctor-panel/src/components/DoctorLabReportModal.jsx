import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
export default function DoctorLabReportModal({
  isOpen,
  onClose,
  reportId,
  consultationApi
}) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && reportId) {
      loadReport(reportId);
    } else {
      setReport(null);
      setError(null);
    }
  }, [isOpen, reportId]);
  const loadReport = async id => {
    try {
      setLoading(true);
      setError(null);
      const res = await consultationApi.getLabReport(id);
      setReport(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6">
        <div className="flex justify-between items-center mb-[18px]">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              🔬 Diagnostic Laboratory Report
            </h3>
            <span className="text-xs text-slate-500">Report #{reportId}</span>
          </div>
          <button type="button" onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {loading && <div className="p-9 text-center text-slate-500">Loading report details...</div>}

        {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-xs">
            ⚠️ {error}
          </div>}

        {report && <div className="flex flex-col gap-4">
            {/* Header Box */}
            <div className="bg-sky-50 border border-sky-200 rounded-lg py-3.5 px-4">
              <div className="flex justify-between items-center">
                <span className="text-base font-bold text-primary-700">
                  {report.test_name} ({report.test_code})
                </span>
                <span className="text-[11px] font-bold bg-green-100 text-green-700 py-0.5 px-2 rounded-xl">
                  VERIFIED
                </span>
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Category: <strong>{report.category}</strong> • Sample: <strong>{report.sample_type}</strong>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Patient: <strong>{report.patient_name}</strong> ({report.patient_uhid})
              </div>
            </div>

            {/* Normal Range Reference */}
            {report.normal_range && <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  Standard Reference Range
                </span>
                <div className="text-xs text-slate-900 font-semibold mt-0.5">
                  {report.normal_range} {report.units ? `(${report.units})` : ''}
                </div>
              </div>}

            {/* Findings & Conclusion */}
            <div className="border border-slate-200 rounded-lg p-3.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase">
                Clinical Findings & Conclusion
              </span>
              <div className="text-xs text-slate-800 mt-1.5 leading-relaxed whitespace-pre-wrap">
                {report.conclusion || 'Test completed and verified by laboratory technician.'}
              </div>
              <div className="text-[11px] text-slate-400 mt-2">
                Result Date: {new Date(report.result_date || report.created_at).toLocaleString()}
              </div>
            </div>

            {/* Document Download / View */}
            {report.report_file_url && <div className="flex justify-between items-center bg-slate-50 border border-slate-200 rounded-lg py-3 px-4">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    📎 {report.file_name || 'Laboratory_Report.pdf'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {report.file_size ? `${(report.file_size / 1024).toFixed(1)} KB • ` : ''}Verified diagnostic attachment
                  </div>
                </div>
                <LightButton variant="primary" size="small" onClick={() => {
            const token = localStorage.getItem('token') || '';
            window.open(`http://localhost:5000/api/laboratory/reports/${report.id}/download?token=${token}`, '_blank');
          }}>
                  📥 Open Document
                </LightButton>
              </div>}

            <div className="flex justify-end mt-2">
              <LightButton variant="secondary" onClick={onClose}>
                Close
              </LightButton>
            </div>
          </div>}
      </div>
    </div>;
}