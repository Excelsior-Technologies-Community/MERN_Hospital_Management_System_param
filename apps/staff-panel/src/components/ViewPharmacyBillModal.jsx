import React, { useState, useEffect } from 'react';
import { StatusBadge } from '@hms/shared-ui';
export function ViewPharmacyBillModal({
  isOpen,
  onClose,
  billId,
  pharmacyApi,
  onDispensed
}) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dispensing, setDispensing] = useState(false);
  const [dispenseError, setDispenseError] = useState(null);
  useEffect(() => {
    if (isOpen && billId) {
      loadBillDetails();
    }
  }, [isOpen, billId]);
  const loadBillDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      setDispenseError(null);
      const res = await pharmacyApi.getBill(billId);
      setBill(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const handleDispense = async () => {
    if (!window.confirm(`Are you sure you want to dispense medicines for Bill #${bill.bill_number}? This will decrement inventory stock.`)) {
      return;
    }
    try {
      setDispensing(true);
      setDispenseError(null);
      await pharmacyApi.dispenseBill(billId);
      await loadBillDetails();
      if (onDispensed) onDispensed(bill);
    } catch (err) {
      setDispenseError(err.message);
    } finally {
      setDispensing(false);
    }
  };
  const handlePrint = () => {
    window.print();
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/55 flex items-center justify-center z-50 p-4">
      <div id="pharmacy-bill-modal-content" className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h2 className="m-0 text-lg font-bold text-slate-900">
              🧾 Pharmacy Bill & Dispense Receipt
            </h2>
            <div className="text-xs text-slate-500 mt-0.5">
              Invoice #{bill?.bill_number || billId}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handlePrint} className="py-1.5 px-3 bg-slate-100 border border-slate-300 rounded-md text-xs font-semibold text-slate-700 cursor-pointer">
              🖨️ Print
            </button>
            <button onClick={onClose} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? <div className="p-10 text-center text-slate-500">Loading bill details...</div> : error ? <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg">
              ⚠️ {error}
            </div> : !bill ? <div className="p-5 text-center">Bill details not found.</div> : <div>
              {dispenseError && <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg mb-4">
                  ⚠️ {dispenseError}
                </div>}

              {/* Bill Status Header Card */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-2 gap-4 mb-5">
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Patient Information</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">{bill.patient_name}</div>
                  <div className="text-xs text-slate-600">UHID: <strong className="text-primary">{bill.patient_uhid}</strong></div>
                  <div className="text-xs text-slate-500">Phone: {bill.patient_phone || '—'}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Invoice Information</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    Bill No: {bill.bill_number}
                  </div>
                  <div className="text-xs text-slate-500">
                    Date: {bill.created_at ? new Date(bill.created_at).toLocaleString() : '—'}
                  </div>
                  <div className="text-xs text-slate-500">
                    Doctor: {bill.doctor_name || 'Hospital Doctor'}
                  </div>
                </div>
              </div>

              {/* Status Chips */}
              <div className="flex gap-4 items-center mb-5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 font-semibold">Payment:</span>
                  <span className={"py-1 px-2.5 rounded-xl text-xs font-bold" + " " + (bill.payment_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (bill.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                    {bill.payment_status} ({bill.payment_method || 'PENDING'})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 font-semibold">Dispense Status:</span>
                  <span className={"py-1 px-2.5 rounded-xl text-xs font-bold" + " " + (bill.dispensed_at ? "bg-indigo-100" : "bg-slate-100") + " " + (bill.dispensed_at ? "text-indigo-800" : "text-slate-500")}>
                    {bill.dispensed_at ? `✓ Dispensed on ${new Date(bill.dispensed_at).toLocaleDateString()}` : '⏳ Awaiting Dispensing'}
                  </span>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden mb-5">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">#</th>
                      <th className="py-2.5 px-3 font-semibold">Medicine & Description</th>
                      <th className="py-2.5 px-3 font-semibold">Batch No</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Qty</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Unit Price</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(bill.items || []).map((item, idx) => <tr key={item.id || idx} className="border-b border-slate-100">
                        <td className="py-2.5 px-3 text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{item.brand_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {item.generic_name} {item.strength ? `(${item.strength})` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                          {item.batch_number || 'BATCH-STD'}
                          {item.expiry_date && <div className="text-[10px] text-slate-500">
                              Exp: {item.expiry_date.split('T')[0]}
                            </div>}
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-600">
                          ₹{Number(item.unit_price).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                          ₹{Number(item.total_price).toFixed(2)}
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>

              {/* Financial Calculation Summary */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 flex justify-end mb-6">
                <div className="w-70">
                  <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                    <span>Subtotal:</span>
                    <span>₹{Number(bill.subtotal_amount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-green-600 mb-1.5">
                    <span>Discount:</span>
                    <span>- ₹{Number(bill.discount_amount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mb-2">
                    <span>Tax / GST:</span>
                    <span>+ ₹{Number(bill.tax_amount || 0).toFixed(2)}</span>
                  </div>
                  <div className="border-t border-slate-300 pt-2 flex justify-between text-lg font-extrabold text-slate-900">
                    <span>Net Paid:</span>
                    <span className="text-primary">₹{Number(bill.net_amount || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Dispense Action if Paid but not yet Dispensed */}
              {bill.payment_status === 'COMPLETED' && !bill.dispensed_at && <div className="p-3.5 bg-amber-100 border border-amber-300 rounded-lg flex items-center justify-between mb-5">
                  <div>
                    <div className="font-bold text-amber-800 text-xs">
                      Payment Completed — Pending Stock Dispensing
                    </div>
                    <div className="text-xs text-amber-700">
                      Click below to dispense the prescribed medicines and decrement inventory stock.
                    </div>
                  </div>
                  <button onClick={handleDispense} disabled={dispensing} className={"py-2 px-4 bg-green-600 text-white border-0 rounded-md text-xs font-bold" + " " + (dispensing ? "cursor-not-allowed" : "cursor-pointer")}>
                    {dispensing ? 'Dispensing...' : '📦 Dispense Medicines Now'}
                  </button>
                </div>}

              {/* Footer Close */}
              <div className="flex justify-end">
                <button type="button" onClick={onClose} className="py-[9px] px-5 rounded-md border border-slate-300 bg-white text-slate-600 text-sm font-semibold cursor-pointer">
                  Close
                </button>
              </div>
            </div>}
        </div>
      </div>
    </div>;
}