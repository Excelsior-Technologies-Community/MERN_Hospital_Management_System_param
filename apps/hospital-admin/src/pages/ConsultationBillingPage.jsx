import React, { useState, useEffect, useCallback } from 'react';
import { AppCard, LightButton, StatusBadge } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createBillingApiService } from '../api/billingApi.js';
export default function ConsultationBillingPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const billingApi = createBillingApiService(apiUrl, token);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Metrics
  const [metrics, setMetrics] = useState({
    totalBills: 0,
    completedBills: 0,
    pendingBills: 0,
    totalCollectedAmount: 0,
    pendingAmount: 0
  });

  // Filters
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [paymentMethod, setPaymentMethod] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modals
  const [viewBill, setViewBill] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmTxnRef, setConfirmTxnRef] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState(null);
  const fetchBills = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await billingApi.getConsultationBills({
        paymentStatus,
        paymentMethod,
        dateFrom,
        dateTo,
        search,
        page,
        limit: 15
      });
      setBills(res.data.bills || []);
      setTotalPages(res.data.totalPages || 1);
      if (res.data.metrics) {
        setMetrics(res.data.metrics);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, paymentStatus, paymentMethod, dateFrom, dateTo, search, page]);
  useEffect(() => {
    fetchBills();
  }, [fetchBills]);
  const handleConfirmPayment = async e => {
    e.preventDefault();
    if (!confirmTarget) return;
    try {
      setConfirming(true);
      setConfirmError(null);
      await billingApi.confirmCashPayment(confirmTarget.id, {
        paymentMethod: 'CASH',
        transactionReference: confirmTxnRef
      });
      setActionSuccess(`Cash payment successfully confirmed for bill ${confirmTarget.bill_number}. Email receipt sent.`);
      setConfirmTarget(null);
      setConfirmTxnRef('');
      fetchBills();
    } catch (err) {
      setConfirmError(err.message);
    } finally {
      setConfirming(false);
    }
  };
  const handlePrint = () => {
    window.print();
  };
  return <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 m-0">
            💳 Consultation Billing &amp; Payment Management
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Manage outpatient consultation fees, track cash &amp; UPI collections, and confirm receipts.
          </p>
        </div>
        <LightButton onClick={fetchBills} disabled={loading}>
          🔄 Refresh Bills
        </LightButton>
      </div>

      {/* Success / Error Alerts */}
      {actionSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 py-3 px-4 rounded-lg text-sm flex justify-between items-center">
          <span>✅ {actionSuccess}</span>
          <button onClick={() => setActionSuccess(null)} className="bg-transparent border-0 cursor-pointer text-emerald-800 font-bold">✕</button>
        </div>}
      {error && <div className="bg-red-50 border border-red-200 text-red-800 py-3 px-4 rounded-lg text-sm">
          ⚠️ {error}
        </div>}

      {/* Financial Metrics Cards */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="bg-white py-4 px-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold uppercase">Total Invoices</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{metrics.totalBills}</div>
          <div className="text-xs text-slate-400 mt-1">All outpatient visits</div>
        </div>

        <div className="bg-white py-4 px-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-emerald-600 font-semibold uppercase">Total Collected</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1.5">
            ₹{parseFloat(metrics.totalCollectedAmount || 0).toFixed(2)}
          </div>
          <div className="text-xs text-emerald-500 mt-1">{metrics.completedBills} completed payments</div>
        </div>

        <div className="bg-white py-4 px-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-amber-600 font-semibold uppercase">Pending Cash Amount</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1.5">
            ₹{parseFloat(metrics.pendingAmount || 0).toFixed(2)}
          </div>
          <div className="text-xs text-amber-500 mt-1">{metrics.pendingBills} awaiting confirmation</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <AppCard className="p-5">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              🔍 Search
            </label>
            <input type="text" placeholder="Bill No, Patient, UHID, Doctor..." value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Payment Status
            </label>
            <select value={paymentStatus} onChange={e => {
            setPaymentStatus(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">COMPLETED (Paid)</option>
              <option value="PENDING">PENDING (Cash Awaiting)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Payment Method
            </label>
            <select value={paymentMethod} onChange={e => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs bg-white">
              <option value="ALL">All Methods</option>
              <option value="CASH">CASH</option>
              <option value="UPI_GPAY">UPI / GPay</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Date From
            </label>
            <input type="date" value={dateFrom} onChange={e => {
            setDateFrom(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Date To
            </label>
            <input type="date" value={dateTo} onChange={e => {
            setDateTo(e.target.value);
            setPage(1);
          }} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
          </div>
        </div>
      </AppCard>

      {/* Consultation Bills Table */}
      <AppCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3.5 px-4">Bill Number</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Patient Details</th>
                <th className="py-3.5 px-4">Doctor &amp; Dept</th>
                <th className="py-3.5 px-4">Appointment</th>
                <th className="py-3.5 px-4 text-right">Consultation Fee</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr>
                  <td colSpan="9" className="p-9 text-center text-slate-500">
                    Loading consultation bills...
                  </td>
                </tr> : bills.length === 0 ? <tr>
                  <td colSpan="9" className="p-9 text-center text-slate-500">
                    No consultation bills found matching your filter criteria.
                  </td>
                </tr> : bills.map(b => <tr key={b.id} className="border-b border-slate-100">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {b.bill_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {b.bill_date ? String(b.bill_date).split('T')[0] : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">
                        {b.patient_first_name} {b.patient_last_name}
                      </div>
                      <div className="text-[11px] text-slate-500">UHID: {b.patient_uhid}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{b.doctor_name}</div>
                      <div className="text-[11px] text-slate-500">{b.department_name || b.doctor_specialization}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs text-slate-800">Token #{b.token_number}</div>
                      <div className="text-[11px] text-slate-500">{b.appointment_time}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900">
                      ₹{parseFloat(b.total_amount || b.consultation_fee || 0).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={"py-1 px-2 rounded text-[11px] font-bold" + " " + (b.payment_method === 'UPI_GPAY' ? "bg-blue-50" : "bg-slate-100") + " " + (b.payment_method === 'UPI_GPAY' ? "text-blue-700" : "text-slate-600")}>
                        {b.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={b.payment_status} />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex gap-2 justify-center">
                        <button onClick={() => setViewBill(b)} className="py-1.5 px-3 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-900 cursor-pointer">
                          👁️ Receipt
                        </button>

                        {b.payment_status === 'PENDING' && <button onClick={() => {
                    setConfirmTarget(b);
                    setConfirmTxnRef('');
                    setConfirmError(null);
                  }} className="py-1.5 px-3 rounded-md border-0 bg-green-600 text-xs font-bold text-white cursor-pointer">
                            💰 Confirm Cash
                          </button>}
                      </div>
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && <div className="flex justify-between items-center py-3.5 px-5 border-t border-slate-200">
            <span className="text-xs text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className={"py-1.5 px-3.5 rounded-md border border-slate-300 bg-white" + " " + (page <= 1 ? "cursor-not-allowed" : "cursor-pointer")}>
                Previous
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className={"py-1.5 px-3.5 rounded-md border border-slate-300 bg-white" + " " + (page >= totalPages ? "cursor-not-allowed" : "cursor-pointer")}>
                Next
              </button>
            </div>
          </div>}
      </AppCard>

      {/* Modal: View & Printable Official Bill Receipt */}
      {viewBill && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="m-0 text-lg font-extrabold text-slate-900">
                🧾 Official Consultation Bill Receipt
              </h3>
              <button onClick={() => setViewBill(null)} className="bg-transparent border-0 text-xl cursor-pointer text-slate-500">✕</button>
            </div>

            <div id="printable-consultation-receipt" className="p-6">
              {/* Hospital Header */}
              <div className="text-center border-b-2 border-slate-900 pb-4 mb-5">
                <h2 className="m-0 text-2xl font-extrabold text-slate-900">
                  {viewBill.hospital_name || 'Hospital Management System'}
                </h2>
                <div className="text-xs text-slate-500 mt-1">
                  Hospital Code: {viewBill.hospital_code || 'HOSP'} | Tel: {viewBill.hospital_phone || '+91 800-000-0000'} | Email: {viewBill.hospital_email || 'reception@hospital.com'}
                </div>
                <div className="text-xs font-bold text-primary mt-2 uppercase tracking-wider">
                  Outpatient Consultation Fee Receipt
                </div>
              </div>

              {/* Bill Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs mb-5">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 uppercase font-bold">Patient Details</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {viewBill.patient_first_name} {viewBill.patient_last_name}
                  </div>
                  <div className="text-slate-600 mt-0.5">UHID: <strong>{viewBill.patient_uhid}</strong></div>
                  <div className="text-slate-500 mt-0.5">Phone: {viewBill.patient_phone || 'N/A'}</div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 uppercase font-bold">Consultation Info</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {viewBill.doctor_name}
                  </div>
                  <div className="text-slate-600 mt-0.5">Dept: {viewBill.department_name || viewBill.doctor_specialization}</div>
                  <div className="text-slate-500 mt-0.5">Token #{viewBill.token_number} | Time: {viewBill.appointment_time}</div>
                </div>
              </div>

              {/* Invoice Meta Table */}
              <table className="w-full border-collapse text-xs mb-5">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 text-slate-500 w-2/5">Bill Number:</td>
                    <td className="p-2 font-bold text-slate-900">{viewBill.bill_number}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 text-slate-500">Bill / Invoice Date:</td>
                    <td className="p-2 text-slate-800">{viewBill.bill_date ? String(viewBill.bill_date).split('T')[0] : 'N/A'}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 text-slate-500">Appointment ID:</td>
                    <td className="p-2 text-slate-800">#{viewBill.appointment_id}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 text-slate-500">Payment Method:</td>
                    <td className="p-2 font-semibold text-slate-800">
                      {viewBill.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : 'CASH'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 text-slate-500">Payment Status:</td>
                    <td className="p-2">
                      <StatusBadge status={viewBill.payment_status} />
                    </td>
                  </tr>
                  {viewBill.paid_at && <tr className="border-b border-slate-200">
                      <td className="p-2 text-slate-500">Receipt / Paid At:</td>
                      <td className="p-2 text-emerald-600 font-semibold">
                        {new Date(viewBill.paid_at).toLocaleString()}
                      </td>
                    </tr>}
                  {viewBill.received_by_name && <tr className="border-b border-slate-200">
                      <td className="p-2 text-slate-500">Payment Received By:</td>
                      <td className="p-2 text-slate-800">{viewBill.received_by_name} ({viewBill.received_by_role || 'Staff'})</td>
                    </tr>}
                </tbody>
              </table>

              {/* Fee Breakdown */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 mb-5">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-600">Doctor Outpatient Consultation Fee:</span>
                  <span className="font-bold text-slate-900">₹{parseFloat(viewBill.consultation_fee || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-extrabold border-t-2 border-slate-900 pt-2.5 text-emerald-600">
                  <span>Total Amount Paid:</span>
                  <span>₹{parseFloat(viewBill.total_amount || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="text-xs text-slate-500 italic text-center">
                Note: Pharmacy medications and laboratory investigations are billed separately by respective departments.
              </div>
            </div>

            <div className="py-4 px-6 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
              <button onClick={handlePrint} className="py-2 px-[18px] rounded-md bg-primary text-white border-0 font-bold cursor-pointer">
                🖨️ Print Receipt
              </button>
              <button onClick={() => setViewBill(null)} className="py-2 px-[18px] rounded-md bg-white border border-slate-300 text-slate-600 font-semibold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>}

      {/* Modal: Confirm Cash Payment */}
      {confirmTarget && <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/50 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="py-[18px] px-6 border-b border-slate-200 bg-green-50 flex justify-between items-center">
              <h3 className="m-0 text-base font-extrabold text-green-800">
                💰 Confirm Cash Payment Receipt
              </h3>
              <button onClick={() => setConfirmTarget(null)} className="bg-transparent border-0 text-lg cursor-pointer text-green-800">✕</button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-6 flex flex-col gap-4">
              {confirmError && <div className="bg-red-50 border border-red-200 text-red-800 py-2.5 px-3.5 rounded-md text-xs">
                  ⚠️ {confirmError}
                </div>}

              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs text-slate-500">Bill Number:</span>
                  <span className="text-xs font-bold text-slate-900">{confirmTarget.bill_number}</span>
                </div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs text-slate-500">Patient:</span>
                  <span className="text-xs font-semibold text-slate-900">{confirmTarget.patient_first_name} {confirmTarget.patient_last_name} ({confirmTarget.patient_uhid})</span>
                </div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs text-slate-500">Doctor:</span>
                  <span className="text-xs font-semibold text-slate-900">{confirmTarget.doctor_name}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 mt-1.5">
                  <span className="text-sm font-bold text-slate-900">Amount Due:</span>
                  <span className="text-lg font-extrabold text-green-600">₹{parseFloat(confirmTarget.total_amount || 0).toFixed(2)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Cash Receipt / Reference Memo (Optional)
                </label>
                <input type="text" placeholder="e.g. Counter Cash #A42" value={confirmTxnRef} onChange={e => setConfirmTxnRef(e.target.value)} className="w-full py-[9px] px-3 rounded-md border border-slate-300 text-xs" />
              </div>

              <div className="text-xs text-slate-500 leading-relaxed">
                ℹ️ Upon confirming, this bill status will update to <strong>COMPLETED</strong>, become visible in the patient portal, and trigger an automated email receipt to the patient.
              </div>

              <div className="flex justify-end gap-2.5 mt-2">
                <button type="button" onClick={() => setConfirmTarget(null)} disabled={confirming} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={confirming} className={"py-2 px-[18px] rounded-md border-0 bg-green-600 text-white font-bold" + " " + (confirming ? "cursor-not-allowed" : "cursor-pointer")}>
                  {confirming ? 'Confirming...' : 'Confirm Cash Received'}
                </button>
              </div>
            </form>
          </div>
        </div>}
    </div>;
}