/**
 * Super Admin - Hospital Management API Service
 */

export function createHospitalApiService(apiUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getHospitals({ search = '', status = '', page = 1, limit = 10 } = {}) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (status && status !== 'ALL') params.append('status', status);
      params.append('page', page);
      params.append('limit', limit);

      const res = await fetch(`${apiUrl}/hospitals?${params.toString()}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospitals');
      return data;
    },

    async getHospitalById(id) {
      const res = await fetch(`${apiUrl}/hospitals/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital details');
      return data;
    },

    async createHospital(payload) {
      const res = await fetch(`${apiUrl}/hospitals`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create hospital');
      return data;
    },

    async updateHospital(id, payload) {
      const res = await fetch(`${apiUrl}/hospitals/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update hospital');
      return data;
    },

    async updateHospitalStatus(id, status) {
      const res = await fetch(`${apiUrl}/hospitals/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update hospital status');
      return data;
    },

    async getHospitalAdmins(id) {
      const res = await fetch(`${apiUrl}/hospitals/${id}/admins`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital admins');
      return data;
    },

    async assignHospitalAdmin(id, payload) {
      const res = await fetch(`${apiUrl}/hospitals/${id}/admins`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to assign hospital admin');
      return data;
    },

    async getCountries() {
      const res = await fetch(`${apiUrl}/masters/countries`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch countries');
      return data.data || [];
    },

    async getStates(countryId) {
      const query = countryId ? `?countryId=${encodeURIComponent(countryId)}` : '';
      const res = await fetch(`${apiUrl}/masters/states${query}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch states');
      return data.data || [];
    },

    async getCities(stateId) {
      const query = stateId ? `?stateId=${encodeURIComponent(stateId)}` : '';
      const res = await fetch(`${apiUrl}/masters/cities${query}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch cities');
      return data.data || [];
    },
  };
}

