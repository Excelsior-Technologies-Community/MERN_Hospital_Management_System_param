import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createNotificationApiService } from '../api/notificationApi.js';
export default function EmailNotificationsPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [smtpStatus, setSmtpStatus] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
  const notificationApi = createNotificationApiService(apiUrl, token);
  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await notificationApi.getEmailNotifications({
        status: statusFilter,
        eventType: eventTypeFilter,
        search,
        limit: 50
      });
      setNotifications(res.data.notifications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const loadSmtpStatus = async () => {
    try {
      const res = await notificationApi.getSmtpStatus();
      setSmtpStatus(res.data);
    } catch (err) {
      console.warn('Could not check SMTP status:', err);
    }
  };
  useEffect(() => {
    if (token) {
      loadNotifications();
      loadSmtpStatus();
    }
  }, [apiUrl, token, statusFilter, eventTypeFilter]);
  const handleRetry = async item => {
    try {
      setRetryingId(item.id);
      setError(null);
      await notificationApi.retryEmail(item.id);
      setActionSuccess(`Retry triggered for email #${item.id} to ${item.recipient_email}`);
      loadNotifications();
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err) {
      setError(err.message);
    } finally {
      setRetryingId(null);
    }
  };

  // Metrics
  const totalCount = notifications.length;
  const sentCount = notifications.filter(n => n.status === 'SENT').length;
  const failedCount = notifications.filter(n => n.status === 'FAILED').length;
  const queuedCount = notifications.filter(n => n.status === 'QUEUED').length;
  const getStatusBadgeVariant = st => {
    switch (st) {
      case 'SENT':
        return 'success';
      case 'FAILED':
        return 'danger';
      case 'QUEUED':
      default:
        return 'warning';
    }
  };
  const formatEventType = type => {
    switch (type) {
      case 'APPOINTMENT_BOOKED':
        return '📅 Booking Received';
      case 'APPOINTMENT_CONFIRMED':
        return '✅ Doctor Confirmed';
      case 'APPOINTMENT_AUTO_CANCELLED':
        return '⏰ Auto-Cancelled (4h)';
      case 'APPOINTMENT_CANCELLED':
        return '✕ Cancelled';
      case 'APPOINTMENT_RESCHEDULED':
        return '🔄 Rescheduled';
      case 'APPOINTMENT_REMINDER':
        return '🔔 24h Reminder';
      case 'APPOINTMENT_COMPLETED':
        return '🩺 Consultation Done';
      case 'FOLLOW_UP_CREATED':
        return '📋 Follow-Up Scheduled';
      case 'PHARMACY_PURCHASE':
        return '💊 Pharmacy Receipt';
      default:
        return type || 'Notification';
    }
  };
  return <div className="flex flex-col gap-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 mb-1.5">
          Automated Email Notification System
        </h1>
        <p className="m-0 text-sm text-slate-500">
          Real-time delivery tracking, automated 24-hour reminders, appointment lifecycle updates, and pharmacy receipts
        </p>
      </div>

      {/* Action Alerts */}
      {actionSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg py-3 px-4 text-sm">
          ✅ {actionSuccess}
        </div>}
      {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg py-3 px-4 text-sm">
          ⚠️ {error}
        </div>}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
          <span className="text-xs text-slate-500 font-semibold uppercase">Total Tracked</span>
          <div className="text-3xl font-extrabold text-slate-900 mt-1">{totalCount}</div>
          <span className="text-xs text-slate-500">Outbound automated notifications</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
          <span className="text-xs text-slate-500 font-semibold uppercase">Delivered Successfully</span>
          <div className="text-3xl font-extrabold text-green-600 mt-1">{sentCount}</div>
          <span className="text-xs text-green-600">Confirmed SMTP dispatch</span>
        </div>

        <div className={"rounded-xl py-[18px] px-5" + " " + (failedCount > 0 ? "bg-red-50" : "bg-white") + " " + (failedCount > 0 ? "border border-red-300" : "border border-slate-200")}>
          <span className={"text-xs font-semibold uppercase" + " " + (failedCount > 0 ? "text-red-800" : "text-slate-500")}>
            Failed Deliveries
          </span>
          <div className="text-3xl font-extrabold text-red-600 mt-1">{failedCount}</div>
          <span className="text-xs text-red-600">Requires attention / retry</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5">
          <span className="text-xs text-slate-500 font-semibold uppercase">Queued</span>
          <div className="text-3xl font-extrabold text-primary mt-1">{queuedCount}</div>
          <span className="text-xs text-primary">In dispatch queue</span>
        </div>
      </div>

      {/* Main Table Card */}
      <AppCard title="Outbound Email Delivery Logs" subtitle="Chronological audit records of all patient email communications, deduplication status, and delivery timestamps">
        {/* Controls */}
        <div className="flex justify-between items-center flex-wrap gap-3 mb-5">
          {/* Status and Event Filters */}
          <div className="flex gap-2 flex-wrap">
            {['ALL', 'SENT', 'FAILED', 'QUEUED'].map(st => <button key={st} onClick={() => setStatusFilter(st)} className={"py-1.5 px-3 rounded-full border border-slate-200 text-xs cursor-pointer" + " " + (statusFilter === st ? "border-primary" : "border-slate-300") + " " + (statusFilter === st ? "bg-sky-100" : "bg-white") + " " + (statusFilter === st ? "text-primary-700" : "text-slate-600") + " " + (statusFilter === st ? "font-semibold" : "font-medium")}>
                {st}
              </button>)}

            <select value={eventTypeFilter} onChange={e => setEventTypeFilter(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs text-slate-700">
              <option value="ALL">All Event Types</option>
              <option value="APPOINTMENT_BOOKED">Booking Confirmation</option>
              <option value="APPOINTMENT_CONFIRMED">Doctor Confirmation</option>
              <option value="APPOINTMENT_AUTO_CANCELLED">Automatic Cancellation (4h)</option>
              <option value="APPOINTMENT_CANCELLED">Patient Cancellation</option>
              <option value="APPOINTMENT_RESCHEDULED">Rescheduled</option>
              <option value="APPOINTMENT_REMINDER">24-Hour Reminder</option>
              <option value="APPOINTMENT_COMPLETED">Consultation Completed</option>
              <option value="FOLLOW_UP_CREATED">Follow-Up Scheduled</option>
              <option value="PHARMACY_PURCHASE">Pharmacy Purchase Receipt</option>
            </select>
          </div>

          {/* Search & Refresh */}
          <div className="flex gap-1.5">
            <form onSubmit={e => {
            e.preventDefault();
            loadNotifications();
          }} className="flex gap-1.5">
              <input type="text" placeholder="Search email or subject..." value={search} onChange={e => setSearch(e.target.value)} className="py-1.5 px-2.5 rounded-md border border-slate-300 text-xs w-55" />
              <LightButton variant="secondary" size="small" type="submit">
                Search
              </LightButton>
            </form>

            <button onClick={loadNotifications} className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white text-slate-600 text-xs cursor-pointer">
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? <div className="p-10 text-center text-slate-500">
            Loading email notification logs...
          </div> : notifications.length === 0 ? <div className="py-12 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <div className="text-3xl mb-2">📧</div>
            <div className="text-base font-semibold text-slate-900 mb-1">
              No email notifications found
            </div>
            <div className="text-xs text-slate-500">
              No outbound emails match your selected filter criteria.
            </div>
          </div> : <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-600">
                  <th className="py-3 px-3.5">Event & Subject</th>
                  <th className="py-3 px-3.5">Recipient & Patient</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5">Sent Date / Time</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map(n => <tr key={n.id} onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'} className="border-b border-slate-100 transition-all">
                    {/* Event & Subject */}
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900">{formatEventType(n.event_type)}</div>
                      <div className="text-xs text-slate-700 mt-0.5">{n.subject}</div>
                      {n.dedup_key && <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          Key: {n.dedup_key}
                        </div>}
                    </td>

                    {/* Recipient */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-primary">{n.recipient_email}</div>
                      {n.patient_name && <div className="text-xs text-slate-500">
                          {n.patient_name} {n.patient_uhid ? `(${n.patient_uhid})` : ''}
                        </div>}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3.5">
                      <StatusBadge status={getStatusBadgeVariant(n.status)} label={n.status} />
                      {n.error_message && <div className="text-[11px] text-red-600 mt-1 max-w-[200px]">
                          ⚠️ {n.error_message}
                        </div>}
                    </td>

                    {/* Sent Date / Time */}
                    <td className="py-3 px-3.5 text-slate-600">
                      {n.sent_at ? <>
                          <div>{new Date(n.sent_at).toLocaleDateString()}</div>
                          <div className="text-[11px] text-slate-400">{new Date(n.sent_at).toLocaleTimeString()}</div>
                        </> : <span className="text-slate-400 italic">Pending</span>}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-right">
                      {n.status === 'FAILED' && <LightButton variant="secondary" size="small" disabled={retryingId === n.id} onClick={() => handleRetry(n)}>
                          {retryingId === n.id ? 'Retrying...' : '🔄 Retry'}
                        </LightButton>}
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>}
      </AppCard>
    </div>;
}