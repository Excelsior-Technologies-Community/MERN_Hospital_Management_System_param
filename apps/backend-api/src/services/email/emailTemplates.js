/**
 * Hospital Management System - Automated Email Notification Templates
 * Responsive, clean HTML email templates with hospital branding, structured tables,
 * color-coded badges, and clear clinical instructions.
 */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Calculates arrival time 30 minutes before scheduled time
 * e.g., "10:00:00" -> "09:30 AM"
 */
function calculateEarlyArrivalTime(timeStr) {
  if (!timeStr) return '30 minutes before scheduled time';
  try {
    const parts = String(timeStr).split(':').map(Number);
    let hours = parts[0];
    let minutes = parts[1] || 0;
    let totalMinutes = hours * 60 + minutes - 30;
    if (totalMinutes < 0) totalMinutes += 24 * 60;
    const arrH = Math.floor(totalMinutes / 60);
    const arrM = totalMinutes % 60;
    const ampm = arrH >= 12 ? 'PM' : 'AM';
    const displayH = arrH % 12 || 12;
    const displayM = String(arrM).padStart(2, '0');
    return `${displayH}:${displayM} ${ampm}`;
  } catch {
    return '30 minutes before scheduled time';
  }
}

function formatTimeDisplay(timeStr) {
  if (!timeStr) return '';
  try {
    const parts = String(timeStr).split(':').map(Number);
    const hours = parts[0];
    const minutes = parts[1] || 0;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayH = hours % 12 || 12;
    const displayM = String(minutes).padStart(2, '0');
    return `${displayH}:${displayM} ${ampm}`;
  } catch {
    return timeStr;
  }
}

function formatDateDisplay(dateVal) {
  if (!dateVal) return '';
  if (dateVal instanceof Date) {
    const y = dateVal.getFullYear();
    const m = String(dateVal.getMonth() + 1).padStart(2, '0');
    const d = String(dateVal.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(dateVal);
  if (str.includes('T')) return str.split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  return str;
}

/**
 * Base layout wrapper for all email notifications
 */
function baseLayout({ hospital, title, subtitle, headerColor, contentHtml }) {
  const hospitalName = hospital?.name || 'Hospital Care Network';
  const hospitalCode = hospital?.code ? ` (${hospital.code})` : '';
  const hospitalPhone = hospital?.contact_phone || 'Hospital Reception Desk';
  const hospitalEmail = hospital?.contact_email || 'support@hospital.com';
  const hospitalAddress = [
    hospital?.address_line1,
    hospital?.address_line2,
    hospital?.postal_code,
  ]
    .filter(Boolean)
    .join(', ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f1f5f9;
      padding: 30px 0;
    }
    .main-card {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }
    .header {
      background-color: ${headerColor || '#0284c7'};
      padding: 24px 30px;
      color: #ffffff;
    }
    .header h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .header p {
      margin: 4px 0 0 0;
      font-size: 13px;
      opacity: 0.9;
    }
    .body {
      padding: 28px 30px;
    }
    .boxed-table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
    }
    .boxed-table td {
      padding: 10px 14px;
      font-size: 13px;
      border-bottom: 1px solid #e2e8f0;
    }
    .boxed-table tr:last-child td {
      border-bottom: none;
    }
    .boxed-table td.label {
      font-weight: 600;
      color: #64748b;
      width: 35%;
      background-color: #f1f5f9;
    }
    .boxed-table td.value {
      font-weight: 700;
      color: #0f172a;
    }
    .alert-box {
      border-radius: 8px;
      padding: 14px 16px;
      margin: 18px 0;
      font-size: 13px;
      line-height: 1.5;
    }
    .footer {
      background-color: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 20px 30px;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      line-height: 1.6;
    }
    .footer a {
      color: #0284c7;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table class="main-card" cellpadding="0" cellspacing="0" width="100%">
      <tr>
        <td class="header">
          <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; opacity: 0.85; margin-bottom: 4px;">
            🏥 ${escapeHtml(hospitalName)}${escapeHtml(hospitalCode)}
          </div>
          <h1>${escapeHtml(title)}</h1>
          ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        </td>
      </tr>
      <tr>
        <td class="body">
          ${contentHtml}
        </td>
      </tr>
      <tr>
        <td class="footer">
          <div><strong>${escapeHtml(hospitalName)}</strong></div>
          ${hospitalAddress ? `<div>${escapeHtml(hospitalAddress)}</div>` : ''}
          <div>Helpline: <strong>${escapeHtml(hospitalPhone)}</strong> &bull; Email: <a href="mailto:${escapeHtml(hospitalEmail)}">${escapeHtml(hospitalEmail)}</a></div>
          <div style="margin-top: 10px; font-size: 11px; color: #94a3b8;">
            This is an automated clinical notification. Please do not reply directly to this email.
          </div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

// ============================================================================
// 1. APPOINTMENT BOOKING CONFIRMATION EMAIL TEMPLATE
// ============================================================================
export function renderBookingConfirmationEmail({ hospital, patient, appointment, doctor, department }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'General OPD';
  const appDate = formatDateDisplay(appointment.appointment_date);
  const appTime = formatTimeDisplay(appointment.appointment_time);
  const status = appointment.status || 'PENDING';

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Your appointment booking request has been successfully registered with <strong>${escapeHtml(hospital?.name || 'our hospital')}</strong>.
      ${
        status === 'PENDING'
          ? 'Your booking is currently awaiting doctor confirmation. Under hospital policy, doctors review and confirm pending appointments within a 4-hour confirmation window.'
          : 'Your appointment is confirmed on our clinical schedule.'
      }
    </p>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Patient Name</td>
        <td class="value">${escapeHtml(patientName)} (${escapeHtml(patient.uhid || 'UHID Pending')})</td>
      </tr>
      <tr>
        <td class="label">Hospital</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
      <tr>
        <td class="label">Doctor</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Scheduled Time</td>
        <td class="value">${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Token Number</td>
        <td class="value">#${escapeHtml(appointment.token_number || 'TBD')}</td>
      </tr>
      <tr>
        <td class="label">Status</td>
        <td class="value"><span style="color: #0284c7; font-weight: 800;">${escapeHtml(status)}</span></td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af;">
      ℹ️ <strong>Next Steps:</strong> You will receive an email confirmation once the doctor accepts your booking. You can also view appointment updates in your patient portal anytime.
    </div>
  `;

  return {
    subject: `Appointment Booking Request Received - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Booking Request',
      subtitle: `Booking Reference #${appointment.id}`,
      headerColor: '#0284c7',
      contentHtml,
    }),
  };
}

// ============================================================================
// 2. DOCTOR CONFIRMATION EMAIL TEMPLATE (WITH 30-MIN EARLY ARRIVAL MANDATE)
// ============================================================================
export function renderDoctorConfirmationEmail({ hospital, patient, appointment, doctor, department }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'Clinical OPD';
  const appDate = formatDateDisplay(appointment.appointment_date);
  const appTime = formatTimeDisplay(appointment.appointment_time);
  const earlyArrival = calculateEarlyArrivalTime(appointment.appointment_time);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Your appointment (Appointment ID: #${escapeHtml(appointment.id)}) on <strong>${escapeHtml(appDate)}</strong> at <strong>${escapeHtml(appTime)}</strong> with <strong>${escapeHtml(docName)}</strong> in the <strong>${escapeHtml(deptName)}</strong> department at <strong>${escapeHtml(hospital?.name || 'our hospital')}</strong> has been confirmed.
    </p>

    <!-- Structured Boxed Appointment Details Table -->
    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Appointment Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Appointment Time</td>
        <td class="value">${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Consultation Token</td>
        <td class="value">#${escapeHtml(appointment.token_number || 1)}</td>
      </tr>
      <tr>
        <td class="label">Doctor Name</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department Name</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Hospital Name</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
      <tr>
        <td class="label">Appointment Status</td>
        <td class="value"><span style="color: #16a34a; font-weight: 800;">CONFIRMED</span></td>
      </tr>
    </table>

    <!-- Mandatory 30-Minute Early Arrival Reminder -->
    <div class="alert-box" style="background-color: #f0fdf4; border: 2px solid #86efac; color: #166534;">
      <div style="font-size: 15px; font-weight: 800; margin-bottom: 6px;">
        ⏰ Important Check-In Instruction:
      </div>
      <div>
        Please arrive at least <strong>30 minutes before</strong> your scheduled appointment time (by <strong>${escapeHtml(earlyArrival)}</strong>) to complete the required registration, vital sign checks, and check-in process at the reception desk.
      </div>
    </div>

    <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
      Please bring your patient ID card / UHID (${escapeHtml(patient.uhid || 'N/A')}) and any prior medical records, test results, or prescription slips.
    </p>
  `;

  return {
    subject: `Appointment Confirmed - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Confirmed',
      subtitle: `Scheduled for ${appDate} at ${appTime}`,
      headerColor: '#16a34a',
      contentHtml,
    }),
  };
}

// ============================================================================
// 3. AUTOMATIC CANCELLATION EMAIL TEMPLATE (4-HOUR UNCONFIRMED WINDOW)
// ============================================================================
export function renderAutoCancellationEmail({ hospital, patient, appointment, doctor, department }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'OPD Department';
  const appDate = formatDateDisplay(appointment.appointment_date);
  const appTime = formatTimeDisplay(appointment.appointment_time);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      We regret to inform you that your pending appointment booking request (Appointment ID: #${escapeHtml(appointment.id)}) has been <strong>automatically cancelled</strong>.
    </p>

    <div class="alert-box" style="background-color: #fef2f2; border: 1px solid #fecaca; color: #991b1b;">
      ⚠️ <strong>Cancellation Reason:</strong> The assigned doctor did not confirm the appointment within the required 4-hour confirmation window. Under hospital policy, unconfirmed appointments are released automatically to prevent prolonged waiting.
    </div>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Requested Doctor</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Requested Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Requested Time</td>
        <td class="value">${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Current Status</td>
        <td class="value"><span style="color: #dc2626; font-weight: 800;">CANCELLED (AUTOMATIC)</span></td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #334155; line-height: 1.5;">
      We sincerely apologize for any inconvenience. You may book another consultation slot via the Patient Portal or contact our hospital helpdesk at <strong>${escapeHtml(hospital?.contact_phone || 'our reception')}</strong> to schedule an immediate alternative appointment.
    </p>
  `;

  return {
    subject: `Appointment Automatically Cancelled - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Automatically Cancelled',
      subtitle: `Doctor Confirmation Window Expired`,
      headerColor: '#dc2626',
      contentHtml,
    }),
  };
}

// ============================================================================
// 4. PATIENT-INITIATED / MANUAL CANCELLATION EMAIL TEMPLATE
// ============================================================================
export function renderPatientCancellationEmail({ hospital, patient, appointment, doctor, department, cancellationReason }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'OPD Department';
  const appDate = formatDateDisplay(appointment.appointment_date);
  const appTime = formatTimeDisplay(appointment.appointment_time);
  const reason = cancellationReason || appointment.cancellation_reason || 'Cancelled as per request';

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      This email confirms that your appointment (Appointment ID: #${escapeHtml(appointment.id)}) has been <strong>cancelled</strong>.
    </p>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Doctor</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Scheduled Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Scheduled Time</td>
        <td class="value">${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Cancellation Reason</td>
        <td class="value">${escapeHtml(reason)}</td>
      </tr>
      <tr>
        <td class="label">Status</td>
        <td class="value"><span style="color: #dc2626; font-weight: 800;">CANCELLED</span></td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #f8fafc; border: 1px solid #cbd5e1; color: #475569;">
      If you need medical assistance or would like to reschedule your consultation, please visit your patient portal or call our front desk at <strong>${escapeHtml(hospital?.contact_phone || 'our helpline')}</strong>.
    </div>
  `;

  return {
    subject: `Appointment Cancellation Confirmation - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Cancelled',
      subtitle: `Cancellation Confirmation for Appointment #${appointment.id}`,
      headerColor: '#64748b',
      contentHtml,
    }),
  };
}

// ============================================================================
// 5. APPOINTMENT RESCHEDULING EMAIL TEMPLATE
// ============================================================================
export function renderRescheduledEmail({ hospital, patient, appointment, doctor, department, previousDate, previousTime }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'OPD Department';
  const newDate = formatDateDisplay(appointment.appointment_date);
  const newTime = formatTimeDisplay(appointment.appointment_time);
  const prevDate = formatDateDisplay(previousDate) || 'Previous Date';
  const prevTime = formatTimeDisplay(previousTime) || 'Previous Time';
  const earlyArrival = calculateEarlyArrivalTime(appointment.appointment_time);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Your appointment (Appointment ID: #${escapeHtml(appointment.id)}) with <strong>${escapeHtml(docName)}</strong> has been successfully rescheduled. Please take note of your updated date and time below.
    </p>

    <!-- Schedule Comparison Box -->
    <table style="width: 100%; border-collapse: collapse; margin: 18px 0; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0;">
      <tr style="background-color: #fef2f2; color: #991b1b;">
        <td style="padding: 10px 14px; font-weight: 700; width: 50%;">Previous Schedule:</td>
        <td style="padding: 10px 14px; text-decoration: line-through;">${escapeHtml(prevDate)} at ${escapeHtml(prevTime)}</td>
      </tr>
      <tr style="background-color: #f0fdf4; color: #166534; font-weight: 700;">
        <td style="padding: 12px 14px; font-size: 14px;">Updated New Schedule:</td>
        <td style="padding: 12px 14px; font-size: 14px;">${escapeHtml(newDate)} at ${escapeHtml(newTime)}</td>
      </tr>
    </table>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">New Token Number</td>
        <td class="value">#${escapeHtml(appointment.token_number || 'TBD')}</td>
      </tr>
      <tr>
        <td class="label">Doctor Name</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department Name</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Hospital Name</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
      <tr>
        <td class="label">Status</td>
        <td class="value"><span style="color: #7c3aed; font-weight: 800;">CONFIRMED</span></td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #faf5ff; border: 1px solid #e9d5ff; color: #6b21a8;">
      ⏰ <strong>Check-In Reminder:</strong> Please arrive 30 minutes before your new appointment time (by <strong>${escapeHtml(earlyArrival)}</strong>) to complete registration and check-in.
    </div>
  `;

  return {
    subject: `Appointment Rescheduled - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Rescheduled',
      subtitle: `New Schedule: ${newDate} at ${newTime}`,
      headerColor: '#7c3aed',
      contentHtml,
    }),
  };
}

// ============================================================================
// 6. 24-HOUR APPOINTMENT REMINDER EMAIL TEMPLATE
// ============================================================================
export function renderReminderEmail({ hospital, patient, appointment, doctor, department }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'OPD Department';
  const appDate = formatDateDisplay(appointment.appointment_date);
  const appTime = formatTimeDisplay(appointment.appointment_time);
  const earlyArrival = calculateEarlyArrivalTime(appointment.appointment_time);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      This is a friendly reminder that you have an upcoming confirmed appointment scheduled <strong>tomorrow</strong> at <strong>${escapeHtml(hospital?.name || 'our hospital')}</strong>.
    </p>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Consultation Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Scheduled Time</td>
        <td class="value">${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Token Number</td>
        <td class="value">#${escapeHtml(appointment.token_number || 1)}</td>
      </tr>
      <tr>
        <td class="label">Doctor Name</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department Name</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Hospital Name</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #fffbeb; border: 2px solid #fde68a; color: #92400e;">
      ⏰ <strong>Arrival Protocol:</strong> Please plan to arrive at least 30 minutes before your scheduled appointment time (by <strong>${escapeHtml(earlyArrival)}</strong>) to ensure timely verification, token calling, and reception desk check-in.
    </div>

    <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
      If you need to reschedule or cancel due to an emergency, please log in to your patient portal before the 4-hour emergency window.
    </p>
  `;

  return {
    subject: `Reminder: Upcoming Appointment Tomorrow - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Appointment Reminder (Tomorrow)',
      subtitle: `Scheduled for ${appDate} at ${appTime}`,
      headerColor: '#d97706',
      contentHtml,
    }),
  };
}

// ============================================================================
// 7. APPOINTMENT COMPLETION EMAIL TEMPLATE
// ============================================================================
export function renderCompletionEmail({ hospital, patient, appointment, doctor, department, consultation }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Attending Doctor';
  const deptName = department?.name || 'OPD Department';
  const appDate = formatDateDisplay(appointment.appointment_date);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Thank you for visiting <strong>${escapeHtml(hospital?.name || 'our hospital')}</strong>. Your clinical consultation for Appointment ID <strong>#${escapeHtml(appointment.id)}</strong> has been successfully completed by <strong>${escapeHtml(docName)}</strong>.
    </p>

    <table class="boxed-table">
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment.id)}</td>
      </tr>
      <tr>
        <td class="label">Consultation Date</td>
        <td class="value">${escapeHtml(appDate)}</td>
      </tr>
      <tr>
        <td class="label">Attending Doctor</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Clinical Status</td>
        <td class="value"><span style="color: #059669; font-weight: 800;">COMPLETED</span></td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46;">
      📋 <strong>Digital Medical Records Ready:</strong> Your electronic prescription, clinical summary, follow-up instructions, and recommended laboratory orders are now available in your Patient Portal account under <strong>Consultation Records</strong>.
    </div>

    <p style="font-size: 13px; color: #475569; line-height: 1.5;">
      If medicines were prescribed, you can conveniently purchase and collect them directly from our hospital pharmacy counter.
    </p>
  `;

  return {
    subject: `Consultation Completed - #${appointment.id} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Consultation Completed',
      subtitle: `Medical Records Ready in Patient Portal`,
      headerColor: '#059669',
      contentHtml,
    }),
  };
}

// ============================================================================
// 8. FOLLOW-UP NOTIFICATION EMAIL TEMPLATE
// ============================================================================
export function renderFollowUpEmail({ hospital, patient, followUp, parentAppointment, doctor, department }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Assigned Doctor';
  const deptName = department?.name || 'OPD Department';
  const fuDate = formatDateDisplay(followUp.follow_up_date);
  const fuTime = formatTimeDisplay(followUp.follow_up_time);
  const parentId = parentAppointment?.id || followUp.original_appointment_id;

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Following your recent consultation, <strong>${escapeHtml(docName)}</strong> has scheduled a follow-up review appointment to evaluate your clinical progress and recovery.
    </p>

    <table class="boxed-table">
      <tr>
        <td class="label">Follow-Up Date</td>
        <td class="value">${escapeHtml(fuDate)}</td>
      </tr>
      <tr>
        <td class="label">Follow-Up Time</td>
        <td class="value">${escapeHtml(fuTime)}</td>
      </tr>
      <tr>
        <td class="label">Doctor Name</td>
        <td class="value">${escapeHtml(docName)}</td>
      </tr>
      <tr>
        <td class="label">Department Name</td>
        <td class="value">${escapeHtml(deptName)}</td>
      </tr>
      <tr>
        <td class="label">Hospital Name</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
      ${
        parentId
          ? `<tr>
        <td class="label">Original Appointment</td>
        <td class="value">#${escapeHtml(parentId)}</td>
      </tr>`
          : ''
      }
      <tr>
        <td class="label">Status</td>
        <td class="value"><span style="color: #4f46e5; font-weight: 800;">CONFIRMED</span></td>
      </tr>
    </table>

    ${
      followUp.notes
        ? `<div class="alert-box" style="background-color: #eef2ff; border: 1px solid #c7d2fe; color: #3730a3;">
        📝 <strong>Doctor's Instructions:</strong> ${escapeHtml(followUp.notes)}
      </div>`
        : ''
    }

    <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
      This follow-up appointment is confirmed by default. You can view, reschedule, or cancel this appointment through your patient portal if necessary.
    </p>
  `;

  return {
    subject: `Follow-Up Appointment Scheduled - ${fuDate} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Follow-Up Appointment Scheduled',
      subtitle: `Scheduled for ${fuDate} at ${fuTime}`,
      headerColor: '#4f46e5',
      contentHtml,
    }),
  };
}

// ============================================================================
// 9. PHARMACY MEDICINE PURCHASE CONFIRMATION EMAIL TEMPLATE
// ============================================================================
export function renderPharmacyPurchaseEmail({ hospital, patient, bill, items, doctor }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const billNumber = bill.bill_number;
  const billDate = formatDateDisplay(bill.bill_date || bill.created_at || '');
  const paymentMethod = bill.payment_method || 'CASH';
  const subtotal = parseFloat(bill.subtotal || 0).toFixed(2);
  const taxAmount = parseFloat(bill.tax_amount || 0).toFixed(2);
  const totalAmount = parseFloat(bill.total_amount || bill.net_amount || 0).toFixed(2);
  const discountAmount = parseFloat(bill.discount_amount || 0).toFixed(2);

  const itemsRows = (items || [])
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 10px 8px; font-weight: 600; color: #1e293b;">
          ${escapeHtml(item.medicine_name || item.brand_name || 'Medicine')}
          ${item.strength ? `<span style="font-size: 11px; color: #64748b;">(${escapeHtml(item.strength)})</span>` : ''}
        </td>
        <td style="padding: 10px 8px; text-align: center; color: #334155;">${escapeHtml(item.quantity)}</td>
        <td style="padding: 10px 8px; text-align: right; color: #334155;">₹${parseFloat(item.unit_price || 0).toFixed(2)}</td>
        <td style="padding: 10px 8px; text-align: right; font-weight: 700; color: #0f172a;">₹${parseFloat(item.line_total || item.total_price || (item.quantity * item.unit_price) || 0).toFixed(2)}</td>
      </tr>
    `
    )
    .join('');

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Thank you for purchasing your prescribed medications at <strong>${escapeHtml(hospital?.name || 'our hospital')} Pharmacy</strong>. Your payment has been received and medicines have been dispensed successfully.
    </p>

    <!-- Bill Header Details -->
    <table class="boxed-table">
      <tr>
        <td class="label">Invoice / Bill Number</td>
        <td class="value">${escapeHtml(billNumber)}</td>
      </tr>
      <tr>
        <td class="label">Purchase Date</td>
        <td class="value">${escapeHtml(billDate)}</td>
      </tr>
      <tr>
        <td class="label">Patient Name</td>
        <td class="value">${escapeHtml(patientName)} (${escapeHtml(patient.uhid || 'N/A')})</td>
      </tr>
      <tr>
        <td class="label">Payment Method</td>
        <td class="value">${escapeHtml(paymentMethod)}</td>
      </tr>
      <tr>
        <td class="label">Payment Status</td>
        <td class="value"><span style="color: #059669; font-weight: 800;">COMPLETED</span></td>
      </tr>
    </table>

    <!-- Purchased Medicines Itemized Table -->
    <h4 style="margin: 20px 0 10px 0; font-size: 13px; font-weight: 800; color: #334155; text-transform: uppercase;">
      💊 Purchased Medicines
    </h4>
    <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px;">
      <thead>
        <tr style="background-color: #f1f5f9; color: #475569; text-transform: uppercase; font-size: 11px;">
          <th style="padding: 8px; text-align: left;">Item</th>
          <th style="padding: 8px; text-align: center;">Qty</th>
          <th style="padding: 8px; text-align: right;">Unit Price</th>
          <th style="padding: 8px; text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <!-- Financial Breakdown Table -->
    <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 12px 0 20px 0;">
      <tr>
        <td style="padding: 6px 8px; color: #64748b;">Subtotal:</td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 600; color: #334155;">₹${subtotal}</td>
      </tr>
      ${
        parseFloat(discountAmount) > 0
          ? `<tr>
        <td style="padding: 6px 8px; color: #16a34a;">Discount:</td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 600; color: #16a34a;">-₹${discountAmount}</td>
      </tr>`
          : ''
      }
      <tr>
        <td style="padding: 6px 8px; color: #64748b;">Tax / GST:</td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 600; color: #334155;">₹${taxAmount}</td>
      </tr>
      <tr style="border-top: 2px solid #0f172a; font-size: 15px;">
        <td style="padding: 10px 8px; font-weight: 800; color: #0f172a;">Final Amount Paid:</td>
        <td style="padding: 10px 8px; text-align: right; font-weight: 800; color: #0284c7;">₹${totalAmount}</td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #f0fdfa; border: 1px solid #99f6e4; color: #115e59;">
      ℹ️ Please store medications according to package instructions. For dosage queries, review your prescription or consult your doctor.
    </div>
  `;

  return {
    subject: `Pharmacy Medicine Purchase Receipt - ${billNumber} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Pharmacy Purchase Receipt',
      subtitle: `Invoice #${billNumber}`,
      headerColor: '#0891b2',
      contentHtml,
    }),
  };
}

// ============================================================================
// 10. CONSULTATION BILL PAYMENT CONFIRMATION EMAIL TEMPLATE
// ============================================================================
export function renderConsultationBillPaidEmail({ hospital, patient, doctor, bill, appointment }) {
  const patientName = `${patient.first_name} ${patient.last_name}`;
  const docName = doctor?.name ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Consulting Doctor';
  const docSpec = doctor?.specialization || 'General Consultation';
  const billNumber = bill.bill_number;
  const billDate = formatDateDisplay(bill.bill_date || bill.paid_at || bill.created_at || '');
  const paymentMethod = bill.payment_method === 'UPI_GPAY' ? 'UPI / GPay' : (bill.payment_method || 'CASH');
  const fee = parseFloat(bill.consultation_fee || bill.total_amount || 0).toFixed(2);
  const totalAmount = parseFloat(bill.total_amount || bill.consultation_fee || 0).toFixed(2);
  const appDate = formatDateDisplay(appointment?.appointment_date);
  const appTime = formatTimeDisplay(appointment?.appointment_time);

  const contentHtml = `
    <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(patientName)}</strong>,</p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Thank you for visiting <strong>${escapeHtml(hospital?.name || 'our hospital')}</strong>. Your outpatient consultation fee for Appointment ID <strong>#${escapeHtml(appointment?.id || bill.appointment_id)}</strong> has been successfully received and confirmed.
    </p>

    <!-- Bill Header Details Table -->
    <table class="boxed-table">
      <tr>
        <td class="label">Consultation Bill No.</td>
        <td class="value"><strong>${escapeHtml(billNumber)}</strong></td>
      </tr>
      <tr>
        <td class="label">Appointment ID</td>
        <td class="value">#${escapeHtml(appointment?.id || bill.appointment_id)}</td>
      </tr>
      ${
        appointment?.token_number
          ? `<tr>
        <td class="label">Token Number</td>
        <td class="value">#${escapeHtml(appointment.token_number)}</td>
      </tr>`
          : ''
      }
      <tr>
        <td class="label">Patient Name</td>
        <td class="value">${escapeHtml(patientName)} (${escapeHtml(patient.uhid || 'N/A')})</td>
      </tr>
      <tr>
        <td class="label">Doctor Name</td>
        <td class="value">${escapeHtml(docName)} <span style="font-size: 11px; color: #64748b;">(${escapeHtml(docSpec)})</span></td>
      </tr>
      <tr>
        <td class="label">Hospital</td>
        <td class="value">${escapeHtml(hospital?.name || 'Main Hospital')}</td>
      </tr>
      <tr>
        <td class="label">Appointment Schedule</td>
        <td class="value">${escapeHtml(appDate)} at ${escapeHtml(appTime)}</td>
      </tr>
      <tr>
        <td class="label">Bill / Paid Date</td>
        <td class="value">${escapeHtml(billDate)}</td>
      </tr>
      <tr>
        <td class="label">Payment Method</td>
        <td class="value">${escapeHtml(paymentMethod)}</td>
      </tr>
      <tr>
        <td class="label">Payment Status</td>
        <td class="value"><span style="color: #059669; font-weight: 800;">PAID &amp; COMPLETED</span></td>
      </tr>
    </table>

    <!-- Financial Breakdown Table -->
    <h4 style="margin: 20px 0 10px 0; font-size: 13px; font-weight: 800; color: #334155; text-transform: uppercase;">
      💳 Fee Breakdown
    </h4>
    <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 12px 0 20px 0;">
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px; color: #475569;">Doctor Consultation Fee:</td>
        <td style="padding: 8px; text-align: right; font-weight: 600; color: #1e293b;">₹${fee}</td>
      </tr>
      <tr style="border-top: 2px solid #0f172a; font-size: 15px;">
        <td style="padding: 10px 8px; font-weight: 800; color: #0f172a;">Total Amount Paid:</td>
        <td style="padding: 10px 8px; text-align: right; font-weight: 800; color: #059669;">₹${totalAmount}</td>
      </tr>
    </table>

    <div class="alert-box" style="background-color: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46;">
      🧾 <strong>Official Receipt:</strong> This email serves as an official electronic receipt for your doctor consultation fee. You can also view, print, or download your receipt anytime from the <strong>Bill &amp; Payment</strong> section of your Patient Portal.
    </div>

    <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
      Medicine charges and laboratory investigation fees are billed separately by the respective departments.
    </p>
  `;

  return {
    subject: `Consultation Bill Receipt - ${billNumber} | ${hospital?.name || 'HMS'}`,
    html: baseLayout({
      hospital,
      title: 'Consultation Fee Receipt',
      subtitle: `Official Bill #${billNumber}`,
      headerColor: '#059669',
      contentHtml,
    }),
  };
}

/**
 * 11. User Account Creation & Onboarding Email (Doctor, Staff, Hospital Admin)
 */
export function renderUserOnboardingEmail({ hospital, user, roleTitle, temporaryPassword, portalUrl, portalName, departmentName, specialization }) {
  const contentHtml = `
    <p style="font-size: 15px; line-height: 1.6; margin: 0 0 16px 0;">
      Dear <strong>${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)}</strong>,
    </p>
    <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 20px 0;">
      Your official account as <strong>${escapeHtml(roleTitle)}</strong> at <strong>${escapeHtml(hospital?.name || 'Hospital Management System')}</strong> has been provisioned.
      ${departmentName ? `<br><strong>Department:</strong> ${escapeHtml(departmentName)}` : ''}
      ${specialization ? `<br><strong>Specialization:</strong> ${escapeHtml(specialization)}` : ''}
    </p>

    <!-- Credential Box -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 20px 0;">
      <h4 style="margin: 0 0 12px 0; font-size: 12px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">
        🔐 Your Login Credentials
      </h4>
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b; width: 140px;">Portal Login Email:</td>
          <td style="padding: 10px 0; font-weight: 700; color: #0f172a;">${escapeHtml(user.email)}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Temporary Password:</td>
          <td style="padding: 10px 0;">
            <code style="background-color: #ffffff; border: 1px solid #cbd5e1; padding: 4px 10px; border-radius: 4px; font-family: monospace; font-size: 15px; font-weight: 800; color: #0284c7; letter-spacing: 1px;">
              ${escapeHtml(temporaryPassword)}
            </code>
          </td>
        </tr>
        <tr>
          <td style="padding: 10px 0; color: #64748b;">Portal Access URL:</td>
          <td style="padding: 10px 0;">
            <a href="${escapeHtml(portalUrl)}" style="color: #0284c7; font-weight: 600; text-decoration: underline;" target="_blank">
              ${escapeHtml(portalUrl)}
            </a>
          </td>
        </tr>
      </table>
    </div>

    <!-- Login Button -->
    <div style="text-align: center; margin: 28px 0;">
      <a href="${escapeHtml(portalUrl)}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 700; font-size: 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);" target="_blank">
        Sign In to ${escapeHtml(portalName || 'Hospital Portal')}
      </a>
    </div>

    <!-- Security Alert -->
    <div class="alert-box" style="background-color: #fefce8; border: 1px solid #fef08a; color: #854d0e; padding: 12px 16px; border-radius: 6px; font-size: 13px; line-height: 1.5; margin: 20px 0;">
      ⚠️ <strong>Security Policy Note:</strong> For your security, this temporary password must be changed immediately upon your first sign-in. Please do not share these credentials with anyone.
    </div>
  `;

  return {
    subject: `Welcome to ${hospital?.name || 'HMS'} - Your ${roleTitle} Account Credentials`,
    html: baseLayout({
      hospital,
      title: `Welcome to ${hospital?.name || 'HMS'}`,
      subtitle: `${roleTitle} Account Provisioning`,
      headerColor: '#0284c7',
      contentHtml,
    }),
  };
}

