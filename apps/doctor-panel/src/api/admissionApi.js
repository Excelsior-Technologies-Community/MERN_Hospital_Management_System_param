/**
 * IPD Admission API client for Doctor Panel
 */
export function createAdmissionApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getAdmissionOptions() {
      const res = await fetch(`${baseUrl}/admissions/meta/options`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admission options');
      return data;
    },

    async createAdmission(payload) {
      const res = await fetch(`${baseUrl}/admissions`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create IPD admission');
      return data;
    },

    async getPatientAdmissionHistory(patientId) {
      const res = await fetch(`${baseUrl}/admissions/patient/${patientId}/history`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patient admission history');
      return data;
    },

    async getAdmissionById(id) {
      const res = await fetch(`${baseUrl}/admissions/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admission details');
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
  };
}
