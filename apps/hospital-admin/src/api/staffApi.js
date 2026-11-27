/**
 * Hospital Admin - Staff Management API Service
 */

export function createStaffApiService(apiUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getStaffMeta() {
      const res = await fetch(`${apiUrl}/staff/meta`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch staff form metadata');
      return data.data || { departments: [], designations: [], staffTypes: [] };
    },

    async getStaff({ search = '', departmentId = '', designationId = '', staffType = '', status = 'ALL', page = 1, limit = 10 } = {}) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (departmentId && departmentId !== 'ALL') params.append('departmentId', departmentId);
      if (designationId && designationId !== 'ALL') params.append('designationId', designationId);
      if (staffType && staffType !== 'ALL') params.append('staffType', staffType);
      if (status && status !== 'ALL') params.append('status', status);
      params.append('page', page);
      params.append('limit', limit);

      const res = await fetch(`${apiUrl}/staff?${params.toString()}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch staff members');
      return data;
    },

    async getStaffById(id) {
      const res = await fetch(`${apiUrl}/staff/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch staff details');
      return data;
    },

    async createStaff(payload) {
      const res = await fetch(`${apiUrl}/staff`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create staff account');
      return data;
    },

    async updateStaff(id, payload) {
      const res = await fetch(`${apiUrl}/staff/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update staff profile');
      return data;
    },

    async updateStaffStatus(id, isActive) {
      const res = await fetch(`${apiUrl}/staff/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update staff status');
      return data;
    },
  };
}

