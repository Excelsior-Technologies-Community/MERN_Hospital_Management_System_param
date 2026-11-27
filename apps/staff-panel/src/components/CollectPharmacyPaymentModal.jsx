import React, { useState } from 'react';
export function CollectPharmacyPaymentModal({
  isOpen,
  onClose,
  bill,
  pharmacyApi,
  onPaymentSuccess
}) {
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [dispenseNow, setDispenseNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  if (!isOpen || !bill) return null;
  const handleSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      const res = await pharmacyApi.recordPayment(bill.id, {
        paymentMethod,
        transactionReference: transactionRef.trim() || undefined,
        dispenseNow
      });
      if (onPaymentSuccess) {
        onPaymentSuccess(res.data);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden font-sans">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="m-0 text-base font-bold text-slate-900">
            💵 Collect Pharmacy Payment
          </h3>
          <button onClick={onClose} className="border-0 bg-transparent text-xl text-slate-400 hover:text-slate-600 cursor-pointer p-1">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && <div className="py-2.5 px-3.5 bg-red-50 border border-red-200 text-red-800 rounded-md mb-4 text-xs">
              ⚠️ {error}
            </div>}

          <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 mb-5">
            <div className="flex justify-between mb-1.5">
              <span className="text-xs text-slate-500">Bill Number:</span>
              <span className="text-xs font-bold text-slate-900">{bill.bill_number}</span>
            </div>
            <div className="flex justify-between mb-1.5">
              <span className="text-xs text-slate-500">Patient:</span>
              <span className="text-xs font-semibold text-slate-900">{bill.patient_name} ({bill.patient_uhid})</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
              <span className="text-sm font-bold text-slate-700">Amount Payable:</span>
              <span className="text-lg font-extrabold text-primary">₹{Number(bill.net_amount).toFixed(2)}</span>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Mode
            </label>
            <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white">
              <option value="CASH">Cash Payment</option>
              <option value="UPI_GPAY">UPI / GPay / QR</option>
              <option value="CARD">Debit / Credit Card</option>
            </select>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reference / Transaction ID (Optional)
            </label>
            <input type="text" value={transactionRef} onChange={e => setTransactionRef(e.target.value)} placeholder="e.g. UPI-99882211 or POS Txn #" className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs box-border" />
          </div>

          <div className="mb-6">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={dispenseNow} onChange={e => setDispenseNow(e.target.checked)} className="w-4 h-4" />
              <span className="font-semibold">Dispense medicines immediately (decrement stock)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={onClose} className="py-[9px] px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={"py-[9px] px-5 rounded-md border-0 bg-green-600 text-white text-xs font-bold" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
              {submitting ? 'Recording...' : '✓ Confirm & Collect Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>;
}