export function createHospitalLabApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getHospitalTests(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/laboratory/hospital-tests?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital laboratory tests');
      return data;
    },

    async getAvailableMasterTests() {
      const res = await fetch(`${baseUrl}/laboratory/available-master-tests`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch available master tests');
      return data;
    },

    async getHospitalDepartments() {
      const res = await fetch(`${baseUrl}/departments?limit=100`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital departments');
      return data;
    },

    async assignTest(payload) {
      const res = await fetch(`${baseUrl}/laboratory/hospital-tests`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to assign laboratory test to hospital');
      return data;
    },

    async updateTest(id, payload) {
      const res = await fetch(`${baseUrl}/laboratory/hospital-tests/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update hospital laboratory test');
      return data;
    },

    async toggleStatus(id, isAvailable) {
      const res = await fetch(`${baseUrl}/laboratory/hospital-tests/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isAvailable }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to toggle test availability');
      return data;
    },
  };
}

