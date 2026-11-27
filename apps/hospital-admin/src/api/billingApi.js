/**
 * Consultation Billing API Service for Hospital Admin Panel
 */
export function createBillingApiService(apiUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getConsultationBills(params = {}) {
      const query = new URLSearchParams();
      if (params.paymentStatus && params.paymentStatus !== 'ALL') query.append('paymentStatus', params.paymentStatus);
      if (params.paymentMethod && params.paymentMethod !== 'ALL') query.append('paymentMethod', params.paymentMethod);
      if (params.doctorId) query.append('doctorId', params.doctorId);
      if (params.dateFrom) query.append('dateFrom', params.dateFrom);
      if (params.dateTo) query.append('dateTo', params.dateTo);
      if (params.search) query.append('search', params.search);
      if (params.page) query.append('page', params.page);
      if (params.limit) query.append('limit', params.limit);

      const res = await fetch(`${apiUrl}/consultation-bills?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation bills');
      return data;
    },

    async getConsultationBillById(id) {
      const res = await fetch(`${apiUrl}/consultation-bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation bill details');
      return data;
    },

    async getBillingMetrics() {
      const res = await fetch(`${apiUrl}/consultation-bills/metrics`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch billing metrics');
      return data;
    },

    async confirmCashPayment(id, payload = {}) {
      const res = await fetch(`${apiUrl}/consultation-bills/${id}/confirm-payment`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to confirm cash payment');
      return data;
    },
  };
}
