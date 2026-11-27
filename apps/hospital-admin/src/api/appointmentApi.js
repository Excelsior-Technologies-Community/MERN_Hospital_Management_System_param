export function createAppointmentApiService(baseUrl, token) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return {
    async getMeta() {
      const res = await fetch(`${baseUrl}/appointments/meta`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch appointment metadata');
      return data;
    },

    async getDoctorSlots(doctorId, date) {
      const params = new URLSearchParams({ doctorId, date });
      const res = await fetch(`${baseUrl}/appointments/slots?${params.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch doctor slots');
      return data;
    },

    async getPatients(search = '') {
      const params = new URLSearchParams({ search, limit: 20 });
      const res = await fetch(`${baseUrl}/patients?${params.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch patients');
      return data;
    },

    async getAppointments(filters = {}) {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          params.append(key, val);
        }
      });
      const res = await fetch(`${baseUrl}/appointments?${params.toString()}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch appointments');
      return data;
    },

    async getAppointmentById(id) {
      const res = await fetch(`${baseUrl}/appointments/${id}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch appointment details');
      return data;
    },

    async bookAppointment(payload) {
      const res = await fetch(`${baseUrl}/appointments`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to book appointment');
      return data;
    },

    async rescheduleAppointment(id, payload) {
      const res = await fetch(`${baseUrl}/appointments/${id}/reschedule`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to reschedule appointment');
      return data;
    },

    async cancelAppointment(id, payload) {
      const res = await fetch(`${baseUrl}/appointments/${id}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to cancel appointment');
      return data;
    },

    async confirmAppointment(id) {
      const res = await fetch(`${baseUrl}/appointments/${id}/confirm`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to confirm appointment');
      return data;
    },

    async rejectAppointment(id, reason) {
      const res = await fetch(`${baseUrl}/appointments/${id}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to reject appointment');
      return data;
    },

    async updateStatus(id, status, reason = '') {
      const res = await fetch(`${baseUrl}/appointments/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update appointment status');
      return data;
    },

    async updatePayment(id, payload) {
      const res = await fetch(`${baseUrl}/appointments/${id}/payment`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update consultation payment');
      return data;
    },
  };
}

