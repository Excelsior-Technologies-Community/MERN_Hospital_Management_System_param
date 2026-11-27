export function createMedicineCategoryApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMasterCategories(params = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/pharmacy/master-categories?${query.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch medicine categories');
      return data;
    },

    async createCategory(payload) {
      const res = await fetch(`${baseUrl}/pharmacy/master-categories`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create medicine category');
      return data;
    },

    async updateCategory(id, payload) {
      const res = await fetch(`${baseUrl}/pharmacy/master-categories/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update medicine category');
      return data;
    },

    async toggleStatus(id, isActive) {
      const res = await fetch(`${baseUrl}/pharmacy/master-categories/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to toggle category status');
      return data;
    },
  };
}
