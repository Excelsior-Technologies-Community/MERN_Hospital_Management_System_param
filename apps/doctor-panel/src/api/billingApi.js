/**
 * Consultation Billing API Service for Doctor Panel (Read-Only)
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
      if (params.search) query.append('search', params.search);
      if (params.page) query.append('page', params.page);
      if (params.limit) query.append('limit', params.limit);

      const res = await fetch(`${apiUrl}/consultation-bills?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch doctor consultation bills');
      return data;
    },

    async getConsultationBillById(id) {
      const res = await fetch(`${apiUrl}/consultation-bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch bill details');
      return data;
    },
  };
}
