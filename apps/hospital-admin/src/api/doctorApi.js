/**
 * Hospital Admin - Doctor Management API Service
 */

export function createDoctorApiService(apiUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getDoctorMeta() {
      const res = await fetch(`${apiUrl}/doctors/meta`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch doctor form metadata');
      return data.data || { departments: [], designations: [] };
    },

    async getDoctors({ search = '', departmentId = '', status = 'ALL', page = 1, limit = 10 } = {}) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (departmentId && departmentId !== 'ALL') params.append('departmentId', departmentId);
      if (status && status !== 'ALL') params.append('status', status);
      params.append('page', page);
      params.append('limit', limit);

      const res = await fetch(`${apiUrl}/doctors?${params.toString()}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch doctors');
      return data;
    },

    async getDoctorById(id) {
      const res = await fetch(`${apiUrl}/doctors/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch doctor details');
      return data;
    },

    async createDoctor(payload) {
      const res = await fetch(`${apiUrl}/doctors`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create doctor account');
      return data;
    },

    async updateDoctor(id, payload) {
      const res = await fetch(`${apiUrl}/doctors/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update doctor profile');
      return data;
    },

    async updateDoctorStatus(id, isActive) {
      const res = await fetch(`${apiUrl}/doctors/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update doctor status');
      return data;
    },
  };
}

