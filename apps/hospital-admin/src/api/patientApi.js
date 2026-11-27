/**
 * Hospital Admin - Patient Management API Service
 */

export function createPatientApiService(apiUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getPatientMeta() {
      const res = await fetch(`${apiUrl}/patients/meta`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patient metadata');
      return data.data || { genders: [], bloodGroups: [], countries: [], hospitals: [] };
    },

    async getPatients({ search = '', gender = 'ALL', bloodGroup = 'ALL', page = 1, limit = 10 } = {}) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (gender && gender !== 'ALL') params.append('gender', gender);
      if (bloodGroup && bloodGroup !== 'ALL') params.append('bloodGroup', bloodGroup);
      params.append('page', page);
      params.append('limit', limit);

      const res = await fetch(`${apiUrl}/patients?${params.toString()}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patients');
      return data;
    },

    async getPatientById(id) {
      const res = await fetch(`${apiUrl}/patients/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patient details');
      return data;
    },

    async createPatient(payload) {
      const res = await fetch(`${apiUrl}/patients`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to register patient');
      return data;
    },

    async updatePatient(id, payload) {
      const res = await fetch(`${apiUrl}/patients/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update patient profile');
      return data;
    },

    async addPatientAllergy(id, allergyPayload) {
      const res = await fetch(`${apiUrl}/patients/${id}/allergies`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(allergyPayload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to record patient allergy');
      return data;
    },
  };
}

