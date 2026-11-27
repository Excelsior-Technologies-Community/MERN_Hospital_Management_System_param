import React, { useEffect, useState } from 'react';
import { StatusBadge } from '@hms/shared-ui';
export function ViewConsultationReceiptModal({
  isOpen,
  onClose,
  billId,
  billingApi
}) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && billId) {
      setLoading(true);
      setError(null);
      billingApi.getConsultationBillById(billId).then(res => {
        setBill(res.data);
      }).catch(err => {
        setError(err.message);
      }).finally(() => {
        setLoading(false);
      });
    } else {
      setBill(null);
    }
  }, [isOpen, billId]);
  if (!isOpen) return null;
  const handlePrint = () => {
    window.print();
  };
  return <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-xl">🧾</span>
            <h3 className="m-0 text-lg font-bold text-slate-900">
              Consultation Fee Official Receipt
            </h3>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto">
          {loading && <div className="p-10 text-center text-slate-500">
              Loading official receipt...
            </div>}

          {error && <div className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-lg text-sm">
              ⚠️ {error}
            </div>}

          {bill && !loading && <div id="patient-consultation-receipt">
              {/* Hospital Header */}
              <div className="text-center border-b-2 border-slate-900 pb-3.5 mb-[18px]">
                <h2 className="m-0 text-2xl font-extrabold text-slate-900">
                  {bill.hospital_name || 'Hospital Management System'}
                </h2>
                <div className="text-xs text-slate-500 mt-1">
                  {bill.hospital_address_line1 ? `${bill.hospital_address_line1}, ` : ''}
                  {bill.hospital_postal_code ? `Postal Code: ${bill.hospital_postal_code}` : ''}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Phone: {bill.hospital_phone || '+91 800-000-0000'} | Email: {bill.hospital_email || 'billing@hospital.com'}
                </div>
                <div className="inline-block bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full py-[3px] px-3 text-[11px] font-bold mt-2 uppercase tracking-wider">
                  ✓ Outpatient Consultation Receipt
                </div>
              </div>

              {/* Patient & Doctor Two-Column Grid */}
              <div className="grid grid-cols-2 gap-3.5 mb-[18px]">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                  <div className="text-[11px] text-slate-500 font-bold uppercase">
                    PATIENT DETAILS
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {bill.patient_first_name} {bill.patient_last_name}
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    UHID: <strong>{bill.patient_uhid}</strong>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Contact: {bill.patient_phone || 'N/A'}
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                  <div className="text-[11px] text-slate-500 font-bold uppercase">
                    CONSULTING DOCTOR
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {bill.doctor_name}
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    {bill.department_name || bill.doctor_specialization || 'Outpatient Clinic'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Token #{bill.token_number} | {bill.appointment_time}
                  </div>
                </div>
              </div>

              {/* Invoice Meta Table */}
              <table className="w-full border-collapse text-xs mb-[18px]">
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="p-2 text-slate-500 w-2/5">Receipt / Bill Number:</td>
                    <td className="p-2 font-bold text-slate-900">{bill.bill_number}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="p-2 text-slate-500">Appointment ID:</td>
                    <td className="p-2 text-slate-800">#{bill.appointment_id}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="p-2 text-slate-500">Appointment Date:</td>
                    <td className="p-2 text-slate-800">{bill.appointment_date} at {bill.appointment_time}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="p-2 text-slate-500">Payment Method:</td>
                    <td className="p-2 font-semibold text-slate-800">
                      {bill.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="p-2 text-slate-500">Payment Status:</td>
                    <td className="p-2">
                      <StatusBadge status={bill.payment_status} />
                    </td>
                  </tr>
                  {bill.paid_at && <tr className="border-b border-slate-100">
                      <td className="p-2 text-slate-500">Payment Received Date:</td>
                      <td className="p-2 text-emerald-600 font-semibold">
                        {new Date(bill.paid_at).toLocaleString()}
                      </td>
                    </tr>}
                  {bill.received_by_name && <tr className="border-b border-slate-100">
                      <td className="p-2 text-slate-500">Cashier / Receptionist:</td>
                      <td className="p-2 text-slate-800">{bill.received_by_name}</td>
                    </tr>}
                </tbody>
              </table>

              {/* Financial Total Box */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 mb-4">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-600">Doctor Outpatient Consultation Fee:</span>
                  <span className="font-bold text-slate-900">₹{parseFloat(bill.consultation_fee || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-extrabold border-t-2 border-slate-900 pt-2.5 text-emerald-600">
                  <span>Total Amount Paid:</span>
                  <span>₹{parseFloat(bill.total_amount || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="text-xs text-slate-500 italic text-center leading-normal">
                Note: Pharmacy medications and laboratory investigations are billed separately by respective departments.
              </div>
            </div>}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          {bill && <button onClick={handlePrint} className="py-[9px] px-[18px] rounded-md bg-primary text-white border-0 font-bold cursor-pointer inline-flex items-center gap-1.5">
              🖨️ Print Receipt
            </button>}
          <button onClick={onClose} className="py-[9px] px-[18px] rounded-md bg-white border border-slate-300 text-slate-600 font-semibold cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>;
}
export default ViewConsultationReceiptModal;