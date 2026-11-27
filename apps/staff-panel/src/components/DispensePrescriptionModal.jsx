import React, { useState, useEffect } from 'react';
import { StatusBadge } from '@hms/shared-ui';
export function DispensePrescriptionModal({
  isOpen,
  onClose,
  prescriptionId,
  pharmacyApi,
  onSuccess
}) {
  const [prescription, setPrescription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Billing configuration
  const [selectedBatches, setSelectedBatches] = useState({}); // { [medicineId]: batchId }
  const [quantities, setQuantities] = useState({}); // { [medicineId]: quantity }
  const [dispenseMode, setDispenseMode] = useState('IMMEDIATE'); // 'IMMEDIATE' | 'BILL_ONLY'
  const [discountAmount, setDiscountAmount] = useState('0.00');
  const [taxAmount, setTaxAmount] = useState('0.00');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  useEffect(() => {
    if (isOpen && prescriptionId) {
      loadPrescriptionDetails();
    }
  }, [isOpen, prescriptionId]);
  const loadPrescriptionDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      setSubmitError(null);
      const res = await pharmacyApi.getPrescription(prescriptionId);
      const data = res.data;
      setPrescription(data);

      // Auto-select first available batch and set quantities for each item
      const initialBatches = {};
      const initialQtys = {};
      (data.items || []).forEach(item => {
        if (item.batches && item.batches.length > 0) {
          initialBatches[item.medicine_id] = item.batches[0].id;
        }
        initialQtys[item.medicine_id] = item.total_quantity || 1;
      });
      setSelectedBatches(initialBatches);
      setQuantities(initialQtys);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;

  // Calculate pricing
  let subtotal = 0;
  if (prescription && prescription.items) {
    prescription.items.forEach(item => {
      const batchId = selectedBatches[item.medicine_id];
      const batch = (item.batches || []).find(b => b.id === Number(batchId));
      const price = batch ? Number(batch.unit_price) : Number(item.default_unit_price || 0);
      const qty = parseInt(quantities[item.medicine_id], 10) || item.total_quantity || 1;
      subtotal += price * qty;
    });
  }
  const discount = Math.max(0, parseFloat(discountAmount) || 0);
  const tax = Math.max(0, parseFloat(taxAmount) || 0);
  const netAmount = Math.max(0, Math.round((subtotal - discount + tax) * 100) / 100);
  const handleDispenseSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setSubmitError(null);

      // Check if all items have a selected batch
      for (const item of prescription.items || []) {
        if (!selectedBatches[item.medicine_id]) {
          throw new Error(`Please select an inventory batch for "${item.brand_name}"`);
        }
      }
      const isImmediate = dispenseMode === 'IMMEDIATE';
      const itemsPayload = (prescription.items || []).map(item => {
        const batchId = selectedBatches[item.medicine_id];
        const batch = item.batches.find(b => b.id === Number(batchId));
        const qty = parseInt(quantities[item.medicine_id], 10) || item.total_quantity || 1;
        return {
          medicineId: item.medicine_id,
          inventoryId: Number(batchId),
          quantity: qty,
          unitPrice: batch ? Number(batch.unit_price) : Number(item.default_unit_price)
        };
      });
      const res = await pharmacyApi.createBill({
        prescriptionId: prescription.id,
        patientId: prescription.patient_id,
        items: itemsPayload,
        discountAmount: discount,
        taxAmount: tax,
        paymentMethod: isImmediate ? paymentMethod : undefined,
        paymentStatus: isImmediate ? 'COMPLETED' : 'PENDING',
        dispenseNow: isImmediate
      });
      if (onSuccess) {
        onSuccess(res.data);
      }
      onClose();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  return <div className="fixed inset-0 bg-slate-900/55 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h2 className="m-0 text-lg font-bold text-slate-900">
              💊 Dispense Prescription & Pharmacy Billing
            </h2>
            <div className="text-xs text-slate-500 mt-0.5">
              Prescription #{prescriptionId}
            </div>
          </div>
          <button onClick={onClose} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? <div className="p-10 text-center text-slate-500">Loading prescription details...</div> : error ? <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg">
              ⚠️ {error}
            </div> : !prescription ? <div className="p-5 text-center">Prescription not found.</div> : <form onSubmit={handleDispenseSubmit}>
              {submitError && <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg mb-4 text-xs">
                  ⚠️ {submitError}
                </div>}

              {/* Patient & Doctor Card */}
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-2 gap-4 mb-5">
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Patient Details</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{prescription.patient_name}</div>
                  <div className="text-xs text-slate-600">UHID: <strong className="text-primary">{prescription.patient_uhid}</strong></div>
                  <div className="text-xs text-slate-500">Phone: {prescription.patient_phone || '—'}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Doctor & Visit</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{prescription.doctor_name}</div>
                  <div className="text-xs text-slate-600">{prescription.doctor_specialization || 'Consultant'}</div>
                  <div className="text-xs text-slate-500">Date: {prescription.prescription_date ? prescription.prescription_date.split('T')[0] : '—'}</div>
                </div>
              </div>

              {/* Prescription Items Table */}
              <h4 className="mb-3 text-sm font-bold text-slate-900">
                Prescribed Medicines & Batch Selection
              </h4>

              <div className="border border-slate-200 rounded-lg overflow-hidden mb-5">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">Medicine</th>
                      <th className="py-2.5 px-3 font-semibold">Dosage & Qty</th>
                      <th className="py-2.5 px-3 font-semibold">Dispense From Batch</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(prescription.items || []).map(item => {
                  const batchId = selectedBatches[item.medicine_id];
                  const batch = (item.batches || []).find(b => b.id === Number(batchId));
                  const price = batch ? Number(batch.unit_price) : Number(item.default_unit_price || 0);
                  const qty = parseInt(quantities[item.medicine_id], 10) || item.total_quantity || 1;
                  const lineTotal = price * qty;
                  return <tr key={item.id} className="border-b border-slate-100">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{item.brand_name}</div>
                            <div className="text-[11px] text-slate-500">
                              {item.generic_name} ({item.strength})
                            </div>
                            <div className="text-[11px] text-primary">{item.instructions || item.meal_timing || ''}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <input type="number" min="1" max={batch ? batch.quantity_in_stock : undefined} value={quantities[item.medicine_id] !== undefined ? quantities[item.medicine_id] : item.total_quantity} onChange={e => {
                          const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                          setQuantities({
                            ...quantities,
                            [item.medicine_id]: val
                          });
                        }} className="w-[65px] py-[5px] px-2 border border-slate-300 rounded text-xs font-bold text-slate-900" />
                              <span className="text-xs text-slate-500">units</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1">
                              Rx: {item.dosage} • {item.frequency}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 min-w-55">
                            {item.batches && item.batches.length > 0 ? <select value={selectedBatches[item.medicine_id] || ''} onChange={e => setSelectedBatches({
                        ...selectedBatches,
                        [item.medicine_id]: e.target.value
                      })} className="w-full py-[7px] px-2.5 border border-slate-300 rounded-md text-xs bg-white">
                                {item.batches.map(b => <option key={b.id} value={b.id}>
                                    {b.batch_number} (Exp: {b.expiry_date.split('T')[0]}, Stock: {b.quantity_in_stock}, ₹{Number(b.unit_price).toFixed(2)})
                                  </option>)}
                              </select> : <span className="text-red-600 font-semibold text-xs">
                                ⚠️ No active stock available
                              </span>}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                            ₹{lineTotal.toFixed(2)}
                          </td>
                        </tr>;
                })}
                  </tbody>
                </table>
              </div>

              {/* Bill Totals & Payment Method */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 mb-6">
                {/* Billing Mode Switcher */}
                <div className="mb-4 pb-3.5 border-b border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-2 uppercase">
                    Billing & Fulfillment Mode
                  </label>
                  <div className="flex gap-5">
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input type="radio" name="dispenseMode" checked={dispenseMode === 'IMMEDIATE'} onChange={() => setDispenseMode('IMMEDIATE')} />
                      <span className={"text-slate-900" + " " + (dispenseMode === 'IMMEDIATE' ? "font-bold" : "font-medium")}>
                        💳 Immediate Payment & Dispense Now
                      </span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input type="radio" name="dispenseMode" checked={dispenseMode === 'BILL_ONLY'} onChange={() => setDispenseMode('BILL_ONLY')} />
                      <span className={"text-slate-900" + " " + (dispenseMode === 'BILL_ONLY' ? "font-bold" : "font-medium")}>
                        🧾 Generate Invoice Only (Payment Pending)
                      </span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-5 items-center">
                  <div>
                    {dispenseMode === 'IMMEDIATE' ? <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Payment Method
                        </label>
                        <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white">
                          <option value="CASH">Cash Payment</option>
                          <option value="UPI_GPAY">UPI / GPay / PhonePe</option>
                          <option value="CARD">Debit / Credit Card</option>
                        </select>
                      </div> : <div className="py-2.5 px-3 bg-amber-100 border border-amber-300 rounded-md text-xs text-amber-800">
                        ℹ️ <strong>Pending Payment:</strong> Invoice will be issued. Payment collection and inventory stock deduction can be completed later at the cashier counter.
                      </div>}

                    <div className="flex gap-3 mt-3">
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                          Discount (₹)
                        </label>
                        <input type="number" step="0.01" min="0" value={discountAmount} onChange={e => setDiscountAmount(e.target.value)} className="w-full py-1.5 px-2 border border-slate-300 rounded text-xs box-border" />
                      </div>
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                          Tax / GST (₹)
                        </label>
                        <input type="number" step="0.01" min="0" value={taxAmount} onChange={e => setTaxAmount(e.target.value)} className="w-full py-1.5 px-2 border border-slate-300 rounded text-xs box-border" />
                      </div>
                    </div>
                  </div>

                  <div className="border-l border-slate-200 pl-5">
                    <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                      <span>Subtotal:</span>
                      <span>₹{subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-green-600 mb-1.5">
                      <span>Discount:</span>
                      <span>- ₹{discount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500 mb-2">
                      <span>Tax / GST:</span>
                      <span>+ ₹{tax.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between text-lg font-extrabold text-slate-900">
                      <span>Net Payable:</span>
                      <span className="text-primary">₹{netAmount.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={onClose} className="py-2.5 px-[18px] rounded-md border border-slate-300 bg-white text-slate-600 text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={"py-2.5 px-[22px] rounded-md border-0 text-white text-sm font-semibold inline-flex items-center gap-2" + " " + (dispenseMode === 'IMMEDIATE' ? "bg-green-600" : "bg-primary") + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
                  {submitting ? 'Processing...' : dispenseMode === 'IMMEDIATE' ? '✓ Collect Payment & Dispense Medicines' : '🧾 Generate Invoice (Payment Pending)'}
                </button>
              </div>
            </form>}
        </div>
      </div>
    </div>;
}