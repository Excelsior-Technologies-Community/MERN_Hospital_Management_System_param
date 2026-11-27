export function createPharmacyApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMyPrescriptions() {
      const res = await fetch(`${baseUrl}/pharmacy/patient/my-prescriptions`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch prescriptions');
      return data;
    },

    async getMyBills() {
      const res = await fetch(`${baseUrl}/pharmacy/patient/my-bills`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy bills');
      return data;
    },

    async getBillDetails(id) {
      const res = await fetch(`${baseUrl}/pharmacy/patient/bills/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch pharmacy bill receipt');
      return data;
    },

    async getMyMedicinesLifecycle() {
      const res = await fetch(`${baseUrl}/pharmacy/patient/my-medicines`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch medicine lifecycle history');
      return data;
    },
  };
}
