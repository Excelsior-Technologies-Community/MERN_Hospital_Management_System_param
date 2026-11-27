export function createHospitalPharmacyApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMedicines(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/medicines?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital medicines');
      return data;
    },

    async getMedicine(id) {
      const res = await fetch(`${baseUrl}/pharmacy/medicines/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch medicine details');
      return data;
    },

    async createMedicine(payload) {
      const res = await fetch(`${baseUrl}/pharmacy/medicines`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add medicine');
      return data;
    },

    async updateMedicine(id, payload) {
      const res = await fetch(`${baseUrl}/pharmacy/medicines/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update medicine');
      return data;
    },

    async toggleStatus(id, isActive) {
      const res = await fetch(`${baseUrl}/pharmacy/medicines/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to toggle medicine status');
      return data;
    },

    async addBatch(id, payload) {
      const res = await fetch(`${baseUrl}/pharmacy/medicines/${id}/batches`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add inventory batch');
      return data;
    },

    async getCategories() {
      const res = await fetch(`${baseUrl}/pharmacy/categories`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch categories');
      return data;
    },

    async getStockTransactions(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/stock-transactions?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch stock transactions');
      return data;
    },

    async getTransactions(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/transactions?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy transactions');
      return data;
    },

    async getDashboard() {
      const res = await fetch(`${baseUrl}/pharmacy/dashboard`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy dashboard');
      return data;
    },

    async getRefunds(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/refunds?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch refunds');
      return data;
    },

    async createRefund(payload) {
      const res = await fetch(`${baseUrl}/pharmacy/refunds`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record refund');
      return data;
    },

    async getBills(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/bills?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch bills');
      return data;
    },

    async getBillById(id) {
      const res = await fetch(`${baseUrl}/pharmacy/bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch bill details');
      return data;
    },
  };
}
