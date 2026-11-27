export function createLabMasterApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMasterTests(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/laboratory/master-tests?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch master laboratory tests');
      return data;
    },

    async createMasterTest(payload) {
      const res = await fetch(`${baseUrl}/laboratory/master-tests`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create master laboratory test');
      return data;
    },

    async updateMasterTest(id, payload) {
      const res = await fetch(`${baseUrl}/laboratory/master-tests/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update master laboratory test');
      return data;
    },

    async toggleStatus(id, isActive) {
      const res = await fetch(`${baseUrl}/laboratory/master-tests/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to toggle master test status');
      return data;
    },
  };
}

