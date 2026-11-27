/**
 * Ward & Bed API Service for Hospital Admin Panel
 */
export function createWardBedApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getWards(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.departmentId) q.append('departmentId', params.departmentId);
      if (params.page) q.append('page', params.page);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/wards${qs}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch wards');
      return data;
    },

    async getWardById(id) {
      const res = await fetch(`${baseUrl}/wards/${id}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch ward details');
      return data;
    },

    async createWard(payload) {
      const res = await fetch(`${baseUrl}/wards`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create ward');
      return data;
    },

    async updateWard(id, payload) {
      const res = await fetch(`${baseUrl}/wards/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update ward');
      return data;
    },

    async deleteWard(id) {
      const res = await fetch(`${baseUrl}/wards/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete ward');
      return data;
    },

    async getBeds(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.wardId) q.append('wardId', params.wardId);
      if (params.departmentId) q.append('departmentId', params.departmentId);
      if (params.page) q.append('page', params.page);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/beds${qs}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch beds');
      return data;
    },

    async getBedById(id) {
      const res = await fetch(`${baseUrl}/beds/${id}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch bed details');
      return data;
    },

    async createBed(payload) {
      const res = await fetch(`${baseUrl}/beds`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create bed');
      return data;
    },

    async updateBed(id, payload) {
      const res = await fetch(`${baseUrl}/beds/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update bed');
      return data;
    },

    async deleteBed(id) {
      const res = await fetch(`${baseUrl}/beds/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete bed');
      return data;
    },

    async allocateBed(payload) {
      const res = await fetch(`${baseUrl}/beds/allocate`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to allocate bed');
      return data;
    },

    async transferBed(payload) {
      const res = await fetch(`${baseUrl}/beds/transfer`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to transfer bed');
      return data;
    },

    async getBedMetrics() {
      const res = await fetch(`${baseUrl}/beds/overview/metrics`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch bed metrics');
      return data;
    },

    async getHospitalDepartments() {
      const res = await fetch(`${baseUrl}/departments?status=ACTIVE&limit=100`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch hospital departments');
      return data;
    },
  };
}
