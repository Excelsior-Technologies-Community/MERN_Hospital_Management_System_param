import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function CollectPaymentModal({
  isOpen,
  onClose,
  appointment,
  onPaid,
  apiService
}) {
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [ref, setRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const handleCollect = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      const res = await apiService.updatePayment(appointment.id, {
        paymentStatus: 'COMPLETED',
        paymentMethod,
        transactionReference: ref
      });
      if (onPaid) onPaid(res.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen || !appointment) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden border border-slate-200 font-sans">
        <div className="px-6 py-4 border-b border-emerald-200 bg-emerald-50 flex justify-between items-center">
          <div>
            <h3 className="m-0 text-lg font-bold text-emerald-800">
              💰 Collect Consultation Fee
            </h3>
            <p className="m-0 mt-1 text-xs text-emerald-700">
              Patient: {appointment.patient_name} (Token #{appointment.token_number})
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-emerald-700 hover:text-emerald-900 transition-colors p-1">
            ✕
          </button>
        </div>

        <form onSubmit={handleCollect} className="p-6 flex flex-col gap-4">
          {/* Bill summary */}
          <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 flex justify-between items-center">
            <div>
              <div className="text-xs text-slate-500">Doctor Consultation Fee:</div>
              <div className="text-sm font-semibold text-slate-900">{appointment.doctor_name}</div>
            </div>
            <div className="text-2xl font-extrabold text-green-600">
              ₹{appointment.consultation_fee || appointment.billed_amount}
            </div>
          </div>

          {error && <div className="bg-red-50 border border-red-300 p-2.5 rounded-md text-red-700 text-xs">
              ⚠️ {error}
            </div>}

          {/* Payment Method */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Payment Method
            </label>
            <div className="flex gap-5">
              <label className="text-sm flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="payMethod" value="CASH" checked={paymentMethod === 'CASH'} onChange={e => setPaymentMethod(e.target.value)} />
                💵 Cash
              </label>
              <label className="text-sm flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="payMethod" value="UPI_GPAY" checked={paymentMethod === 'UPI_GPAY'} onChange={e => setPaymentMethod(e.target.value)} />
                📱 UPI / GPay
              </label>
            </div>
          </div>

          {paymentMethod === 'UPI_GPAY' && <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">
                UPI Transaction Reference ID
              </label>
              <input type="text" value={ref} onChange={e => setRef(e.target.value)} placeholder="e.g. UPI-REF-98472918" className="py-2.5 px-3 rounded-md border border-slate-300 text-sm" />
            </div>}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <LightButton variant="secondary" onClick={onClose} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Recording Payment...' : 'Mark as Paid & Generate Receipt'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}