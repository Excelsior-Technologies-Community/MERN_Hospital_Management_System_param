/**
 * IPD Daily Rounds & Inpatient Prescription API client for Doctor Panel
 */
export function createIPDRoundApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getAdmittedPatients(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.wardId) q.append('wardId', params.wardId);
      if (params.myPatients) q.append('myPatients', params.myPatients);
      if (params.page) q.append('page', params.page);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/ipd-rounds/admissions${qs}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admitted patients');
      return data;
    },

    async getAdmissionRounds(admissionId) {
      const res = await fetch(`${baseUrl}/ipd-rounds/admission/${admissionId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch daily rounds');
      return data;
    },

    async getRoundById(id) {
      const res = await fetch(`${baseUrl}/ipd-rounds/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch daily round details');
      return data;
    },

    async getPrescribableMedicines(search = '') {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`${baseUrl}/ipd-rounds/prescribable-medicines${qs}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch prescribable medicines');
      return data;
    },

    async createRound(payload) {
      const res = await fetch(`${baseUrl}/ipd-rounds`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record daily consultation round');
      return data;
    },

    async updateRound(id, payload) {
      const res = await fetch(`${baseUrl}/ipd-rounds/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update daily round');
      return data;
    },
  };
}
