export function createPharmacyApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getPrescriptions(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/prescriptions?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch prescriptions');
      return data;
    },

    async getPrescription(id) {
      const res = await fetch(`${baseUrl}/pharmacy/prescriptions/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch prescription details');
      return data;
    },

    async createBill(payload) {
      const res = await fetch(`${baseUrl}/pharmacy/bills`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to generate pharmacy bill');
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
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy bills');
      return data;
    },

    async getBill(id) {
      const res = await fetch(`${baseUrl}/pharmacy/bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy bill details');
      return data;
    },

    async recordPayment(id, payload) {
      const res = await fetch(`${baseUrl}/pharmacy/bills/${id}/payments`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record payment');
      return data;
    },

    async dispenseBill(id) {
      const res = await fetch(`${baseUrl}/pharmacy/bills/${id}/dispense`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to dispense bill');
      return data;
    },

    async getMedicines(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/medicines?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch medicines');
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
  };
}
