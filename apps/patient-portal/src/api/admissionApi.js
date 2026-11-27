export function createAdmissionApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMyAdmissions() {
      const res = await fetch(`${baseUrl}/admissions/patient/my-admissions`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch your admission records');
      return data;
    },

    async getAdmissionById(id) {
      const res = await fetch(`${baseUrl}/admissions/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch admission details');
      return data;
    },
  };
}
