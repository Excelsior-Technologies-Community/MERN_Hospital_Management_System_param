export function createConsultationApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMyConsultationHistory() {
      const res = await fetch(`${baseUrl}/consultations/my-history`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation history');
      return data;
    },

    async getConsultationById(id) {
      const res = await fetch(`${baseUrl}/consultations/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation details');
      return data;
    },
  };
}

