/**
 * Razorpay Payment API Service for Patient Portal
 */
export function createPaymentApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async createConsultationOrder(payload) {
      const res = await fetch(`${baseUrl}/payments/create-consultation-order`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create consultation payment order');
      return data;
    },

    async createPharmacyOrder(payload) {
      const res = await fetch(`${baseUrl}/payments/create-pharmacy-order`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create pharmacy payment order');
      return data;
    },

    async verifyPayment(payload) {
      const res = await fetch(`${baseUrl}/payments/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to verify payment');
      return data;
    },

    async cancelPayment(payload) {
      const res = await fetch(`${baseUrl}/payments/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record payment cancellation');
      return data;
    },

    async getTransactionStatus(orderId) {
      const res = await fetch(`${baseUrl}/payments/status/${orderId}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to get transaction status');
      return data;
    },
  };
}
