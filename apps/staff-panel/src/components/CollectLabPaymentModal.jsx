import React, { useState } from 'react';
import { LightButton } from '@hms/shared-ui';
export default function CollectLabPaymentModal({
  isOpen,
  onClose,
  order,
  laboratoryApi,
  onPaymentSuccess
}) {
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  if (!isOpen || !order) return null;
  const handleSubmit = async e => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await laboratoryApi.collectPayment(order.id, {
        amount: order.amount_charged,
        paymentMethod,
        notes: transactionRef.trim() || undefined
      });
      if (onPaymentSuccess) {
        onPaymentSuccess();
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
              <span>💳</span> Collect Diagnostic Investigation Fee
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

          {/* Context Card */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm font-bold text-green-800">
                  {order.patient_name}
                </div>
                <div className="text-xs text-gray-600 mt-0.5">
                  UHID: <span className="font-mono text-primary">{order.uhid}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-green-700 font-semibold uppercase">
                  Total Test Fee
                </span>
                <div className="text-2xl font-extrabold text-green-700">
                  ₹{order.amount_charged}
                </div>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Method <span className="text-red-600">*</span>
            </label>
            <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full py-2 px-3 border border-slate-300 rounded-md bg-white text-xs box-border">
              <option value="CASH">Cash (Desk Counter)</option>
              <option value="UPI_GPAY">UPI / QR Code / GPay</option>
              <option value="CARD">Debit / Credit Card (POS Terminal)</option>
              <option value="NET_BANKING">Net Banking / Hospital Billing</option>
            </select>
          </div>

          {/* Reference / Transaction Note */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Transaction Reference / Receipt Note (Optional)
            </label>
            <input type="text" value={transactionRef} onChange={e => setTransactionRef(e.target.value)} placeholder="e.g., UPI Ref #98721 or POS Slip #44" className="w-full py-2 px-3 border border-slate-300 rounded-md text-xs box-border" />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-1">
            <LightButton variant="secondary" onClick={onClose} disabled={loading} type="button">
              Cancel
            </LightButton>
            <LightButton variant="primary" type="submit" disabled={loading}>
              {loading ? 'Recording Payment...' : `Confirm ₹${order.amount_charged} Collected`}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}