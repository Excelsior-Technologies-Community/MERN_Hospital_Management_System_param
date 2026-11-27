/**
 * Notification and Email Delivery API client for Hospital Admin
 */
export function createNotificationApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getEmailNotifications(params = {}) {
      const q = new URLSearchParams();
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.eventType && params.eventType !== 'ALL') q.append('eventType', params.eventType);
      if (params.search) q.append('search', params.search);
      if (params.page) q.append('page', params.page);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/notifications/emails${qs}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch email notification records');
      return data;
    },

    async getEmailNotificationById(id) {
      const res = await fetch(`${baseUrl}/notifications/emails/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch email details');
      return data;
    },

    async retryEmail(id) {
      const res = await fetch(`${baseUrl}/notifications/emails/${id}/retry`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to retry email delivery');
      return data;
    },

    async getSmtpStatus() {
      const res = await fetch(`${baseUrl}/notifications/smtp-status`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch SMTP status');
      return data;
    },
  };
}
