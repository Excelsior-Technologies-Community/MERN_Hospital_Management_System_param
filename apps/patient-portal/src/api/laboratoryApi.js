export function createLaboratoryApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMyLabTests() {
      const res = await fetch(`${baseUrl}/laboratory/patient/my-tests`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch laboratory investigations');
      return data;
    },

    async getReport(reportId) {
      const res = await fetch(`${baseUrl}/laboratory/reports/${reportId}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch laboratory report');
      return data;
    },

    getDownloadUrl(reportId) {
      return `${baseUrl}/laboratory/reports/${reportId}/download?token=${encodeURIComponent(token)}`;
    },
  };
}

