import React, { useState, useEffect } from 'react';
export function ViewPharmacyReceiptModal({
  isOpen,
  onClose,
  billId,
  pharmacyApi
}) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && billId) {
      loadBillDetails();
    }
  }, [isOpen, billId]);
  const loadBillDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await pharmacyApi.getBillDetails(billId);
      setBill(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const handlePrint = () => {
    window.print();
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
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
          {loading ? <div className="p-10 text-center text-slate-500">Loading receipt...</div> : error ? <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg">
              ⚠️ {error}
            </div> : !bill ? <div className="p-5 text-center">Receipt not found.</div> : <div>
              {/* Receipt Header Card */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-2 gap-4 mb-5">
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Hospital Provider</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{bill.hospital_name || 'Hospital Pharmacy'}</div>
                  <div className="text-xs text-slate-500">Prescribed by: {bill.doctor_name || 'Consultant'}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Receipt Details</div>
                  <div className="text-xs font-bold text-slate-900 mt-0.5">
                    Invoice No: {bill.bill_number}
                  </div>
                  <div className="text-xs text-slate-500">
                    Date: {bill.created_at ? new Date(bill.created_at).toLocaleDateString() : '—'}
                  </div>
                </div>
              </div>

              {/* Status Badges */}
              <div className="flex gap-3 mb-5">
                <span className={"py-1 px-2.5 rounded-xl text-xs font-bold" + " " + (bill.payment_status === 'COMPLETED' ? "bg-green-100" : "bg-amber-100") + " " + (bill.payment_status === 'COMPLETED' ? "text-green-800" : "text-amber-800")}>
                  Payment: {bill.payment_status} ({bill.payment_method || 'PENDING'})
                </span>
                <span className={"py-1 px-2.5 rounded-xl text-xs font-bold" + " " + (bill.dispensed_at ? "bg-indigo-100" : "bg-slate-100") + " " + (bill.dispensed_at ? "text-indigo-800" : "text-slate-500")}>
                  Dispensing: {bill.dispensed_at ? `✓ Dispensed on ${new Date(bill.dispensed_at).toLocaleDateString()}` : '⏳ Pending Dispensing'}
                </span>
              </div>

              {/* Purchased Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden mb-5">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">#</th>
                      <th className="py-2.5 px-3 font-semibold">Medicine</th>
                      <th className="py-2.5 px-3 font-semibold">Batch No</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Qty</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Price</th>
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
                          {item.batch_number || '—'}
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

              {/* Financial Breakdown */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 flex justify-end mb-6">
                <div className="w-65">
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
                  <div className="border-t border-slate-300 pt-2 flex justify-between text-base font-extrabold text-slate-900">
                    <span>Total Amount:</span>
                    <span className="text-primary">₹{Number(bill.net_amount || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-end">
                <button type="button" onClick={onClose} className="py-2 px-[18px] rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
                  Close
                </button>
              </div>
            </div>}
        </div>
      </div>
    </div>;
}