import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function ViewLabReportModal({
  isOpen,
  onClose,
  reportId,
  laboratoryApi
}) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && reportId) {
      loadReport();
    } else {
      setReport(null);
      setError(null);
    }
  }, [isOpen, reportId]);
  const loadReport = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await laboratoryApi.getReport(reportId);
      setReport(res.data?.report || res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  const getResultStatusBadge = status => {
    switch (status) {
      case 'NORMAL':
        return {
          cls: 'bg-green-100 text-emerald-800',
          label: 'Normal'
        };
      case 'ABNORMAL':
        return {
          cls: 'bg-amber-100 text-amber-800',
          label: 'Abnormal'
        };
      case 'CRITICAL':
        return {
          cls: 'bg-red-100 text-red-800',
          label: 'Critical'
        };
      case 'INCONCLUSIVE':
      default:
        return {
          cls: 'bg-slate-100 text-slate-600',
          label: status || 'Inconclusive'
        };
    }
  };
  const handleDownload = () => {
    if (!reportId) return;
    const downloadUrl = laboratoryApi.getDownloadUrl(reportId);
    window.open(downloadUrl, '_blank');
  };
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-[18px] px-6 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>📄</span> Diagnostic Investigation Report
            </h3>
            <p className="mt-[3px] text-xs text-slate-500">
              Report Reference #{reportId}
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-[18px]">
          {loading && <div className="text-center p-10 text-slate-500">
              Loading report details...
            </div>}

          {error && <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg p-3 text-xs">
              ⚠️ {error}
            </div>}

          {report && <>
              {/* Summary Card */}
              <div className="bg-sky-50 border border-sky-200 rounded-xl py-4 px-5 flex justify-between items-center">
                <div>
                  <div className="text-base font-bold text-primary-700">
                    {report.test_name} ({report.test_code})
                  </div>
                  <div className="text-xs text-slate-700 mt-0.5">
                    Category: <strong>{report.category}</strong> • Sample: <strong>{report.sample_type || 'General'}</strong>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Patient: <strong>{report.patient_name}</strong> • UHID:{' '}
                    <span className="font-mono text-primary">{report.uhid}</span>
                  </div>
                </div>

                <div className="text-right">
                  {(() => {
                const badge = getResultStatusBadge(report.result_status);
                return <span className={`text-xs font-extrabold px-2.5 py-1 rounded-xl uppercase ${badge.cls}`}>
                        {badge.label}
                      </span>;
              })()}
                  <div className="text-[11px] text-slate-500 mt-1.5">
                    Doctor: {report.doctor_name || 'Assigned Physician'}
                  </div>
                </div>
              </div>

              {/* Verified Diagnostic Findings */}
              <div className="border border-slate-200 rounded-lg p-4">
                <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                  Verified Diagnostic Findings & Conclusion
                </div>
                <div className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {report.conclusion}
                </div>
                {report.notes && <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-600">
                    <strong>Technician Notes:</strong> {report.notes}
                  </div>}
              </div>

              {/* Metadata Timestamps & Laboratory Sign-off */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg py-3.5 px-[18px] grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Sample Collected:</span>{' '}
                  <strong className="text-slate-800">
                    {report.sample_collected_at ? new Date(report.sample_collected_at).toLocaleString() : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Report Generated:</span>{' '}
                  <strong className="text-slate-800">
                    {report.reported_at ? new Date(report.reported_at).toLocaleString() : new Date(report.created_at).toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Laboratory Technician:</span>{' '}
                  <strong className="text-slate-800">{report.uploaded_by_name || 'Staff Specialist'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Attached Document:</span>{' '}
                  <strong className="text-primary">{report.file_name || 'Diagnostic Document'}</strong>
                </div>
              </div>
            </>}
        </div>

        {/* Footer Actions */}
        <div className="py-4 px-6 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <LightButton variant="secondary" onClick={onClose}>
            Close
          </LightButton>

          {report && <LightButton variant="primary" onClick={handleDownload}>
              📥 Download / View Document
            </LightButton>}
        </div>
      </div>
    </div>;
}