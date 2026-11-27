/**
 * Admission API Service for Hospital Admin Panel
 */
export function createAdmissionApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getAdmissions(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.status && params.status !== 'ALL') q.append('status', params.status);
      if (params.dateFrom) q.append('dateFrom', params.dateFrom);
      if (params.dateTo) q.append('dateTo', params.dateTo);
      if (params.page) q.append('page', params.page);
      if (params.limit) q.append('limit', params.limit);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await fetch(`${baseUrl}/admissions${qs}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admissions');
      return data;
    },

    async getAdmissionById(id) {
      const res = await fetch(`${baseUrl}/admissions/${id}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admission details');
      return data;
    },

    async createAdmission(payload) {
      const res = await fetch(`${baseUrl}/admissions`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create admission');
      return data;
    },

    async updateAdmission(id, payload) {
      const res = await fetch(`${baseUrl}/admissions/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update admission');
      return data;
    },

    async dischargePatient(id, payload) {
      const res = await fetch(`${baseUrl}/admissions/${id}/discharge`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to discharge patient');
      return data;
    },

    async getAdmissionOptions() {
      const res = await fetch(`${baseUrl}/admissions/meta/options`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admission options');
      return data;
    },

    async getPatients(search = '') {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`${baseUrl}/patients${q}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patients');
      return data;
    },
  };
}
