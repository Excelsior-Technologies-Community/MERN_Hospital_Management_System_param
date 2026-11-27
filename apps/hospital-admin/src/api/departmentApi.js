/**
 * Hospital Admin - Department Management API Service
 */

export function createDepartmentApiService(apiUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getGlobalDepartments({ availableOnly = false } = {}) {
      const query = availableOnly ? '?availableOnly=true' : '';
      const res = await fetch(`${apiUrl}/departments/global${query}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch global departments');
      return data.data || [];
    },

    async getHospitalDepartments({ search = '', status = 'ALL', page = 1, limit = 10 } = {}) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (status && status !== 'ALL') params.append('status', status);
      params.append('page', page);
      params.append('limit', limit);

      const res = await fetch(`${apiUrl}/departments?${params.toString()}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital departments');
      return data;
    },

    async getHospitalDepartmentById(id) {
      const res = await fetch(`${apiUrl}/departments/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch department details');
      return data;
    },

    async assignDepartment(payload) {
      const res = await fetch(`${apiUrl}/departments`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to assign department');
      return data;
    },

    async updateDepartment(id, payload) {
      const res = await fetch(`${apiUrl}/departments/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update department settings');
      return data;
    },

    async updateDepartmentStatus(id, isActive) {
      const res = await fetch(`${apiUrl}/departments/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update department status');
      return data;
    },
  };
}

