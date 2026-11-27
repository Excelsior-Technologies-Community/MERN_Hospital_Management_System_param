/**
 * Consultation Billing API Service for Patient Portal
 */
export function createBillingApiService(apiUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getMyConsultationBills() {
      const res = await fetch(`${apiUrl}/consultation-bills/my-bills`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation bills');
      return data;
    },

    async getConsultationBillById(id) {
      const res = await fetch(`${apiUrl}/consultation-bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation bill receipt');
      return data;
    },
  };
}
