/**
 * Ward & Bed API Service for Staff Panel
 */
export function createStaffWardBedApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getWards(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/wards${qs}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch wards');
      return data;
    },

    async getBeds(params = {}) {
      const q = new URLSearchParams();
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.wardId) q.append('wardId', params.wardId);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/beds${qs}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch beds');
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
  };
}
