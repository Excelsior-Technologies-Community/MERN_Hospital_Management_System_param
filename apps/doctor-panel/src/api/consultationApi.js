/**
 * Consultation API client for Doctor Panel
 */
export function createConsultationApiService(baseUrl, token) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  return {
    async getPrescribableMedicines(search = '') {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`${baseUrl}/consultations/medicines${q}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch prescribable medicines');
      return data;
    },

    async getAppointmentConsultation(appointmentId) {
      const res = await fetch(`${baseUrl}/consultations/appointment/${appointmentId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch consultation details');
      return data;
    },

    async submitConsultation(payload) {
      const res = await fetch(`${baseUrl}/consultations`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to submit consultation');
      return data;
    },

    async getConsultationById(id) {
      const res = await fetch(`${baseUrl}/consultations/${id}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to retrieve consultation');
      return data;
    },

    async updateConsultation(id, payload) {
      const res = await fetch(`${baseUrl}/consultations/${id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update consultation');
      return data;
    },

    async getPatientHistory(patientId) {
      const res = await fetch(`${baseUrl}/consultations/patient/${patientId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load consultation history');
      return data;
    },

    async getOrderableLabTests(search = '') {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`${baseUrl}/laboratory/orderable-tests${q}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load orderable laboratory tests');
      return data;
    },

    async getAppointmentInvestigations(appointmentId) {
      const res = await fetch(`${baseUrl}/laboratory/investigations/appointment/${appointmentId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load appointment investigations');
      return data;
    },

    async getLabReport(reportId) {
      const res = await fetch(`${baseUrl}/laboratory/reports/${reportId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load laboratory report');
      return data;
    },
  };
}

