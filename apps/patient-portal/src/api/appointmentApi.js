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
  };
}

