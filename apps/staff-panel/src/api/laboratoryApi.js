export function createLaboratoryApiService(baseUrl, token) {
  const getHeaders = (isJson = true) => ({
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  return {
    async getOrders(filters = {}) {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          params.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/laboratory/orders?${params.toString()}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch laboratory orders');
      return data;
    },

    async getOrderById(id) {
      const res = await fetch(`${baseUrl}/laboratory/orders/${id}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch laboratory order details');
      return data;
    },

    async updateStatus(id, testStatus, notes = '') {
      const res = await fetch(`${baseUrl}/laboratory/orders/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ testStatus, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update laboratory test status');
      return data;
    },

    async collectPayment(id, payload) {
      const res = await fetch(`${baseUrl}/laboratory/orders/${id}/payment`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record laboratory payment');
      return data;
    },

    async uploadReport(formData) {
      const res = await fetch(`${baseUrl}/laboratory/reports`, {
        method: 'POST',
        headers: getHeaders(false), // multipart/form-data sets boundary automatically
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to upload laboratory report');
      return data;
    },

    async getReport(reportId) {
      const res = await fetch(`${baseUrl}/laboratory/reports/${reportId}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch laboratory report');
      return data;
    },

    getDownloadUrl(reportId) {
      return `${baseUrl}/laboratory/reports/${reportId}/download?token=${encodeURIComponent(token)}`;
    },
  };
}

