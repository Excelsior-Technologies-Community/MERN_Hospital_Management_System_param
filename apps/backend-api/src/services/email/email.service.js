import { getTransporter, recordSentMail } from './emailTransporter.js';
import * as templates from './emailTemplates.js';
import { env } from '../../config/env.js';

/**
 * Sends an email and records delivery tracking in the database.
 * Concurrency-safe, never throws unhandled errors to caller,
 * and strictly prevents duplicate deliveries for the same dedupKey.
 */
export async function sendEmail(pool, {
  to,
  subject,
  html,
  text,
  hospitalId = null,
  patientId = null,
  appointmentId = null,
  followUpId = null,
  pharmacyBillId = null,
  consultationBillId = null,
  eventType = 'GENERAL',
  templateCode = 'GENERAL',
  dedupKey = null,
  payload = null,
}) {
  if (!to || !to.trim()) {
    console.warn(`[Email Service] Cannot send email for event ${eventType}: Recipient email is missing.`);
    return { success: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const recipientEmail = to.trim().toLowerCase();

  // Basic email validation regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(recipientEmail)) {
    console.warn(`[Email Service] Invalid recipient email address: "${recipientEmail}" for event ${eventType}`);
    // Log as FAILED in tracking table
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO email_notification_tracking
           (hospital_id, patient_id, appointment_id, follow_up_id, pharmacy_bill_id, consultation_bill_id,
            recipient_email, template_code, event_type, subject, dedup_key, status,
            error_message, payload_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'FAILED', 'Invalid email address format', ?)`,
          [
            hospitalId,
            patientId,
            appointmentId,
            followUpId,
            pharmacyBillId,
            consultationBillId,
            recipientEmail,
            templateCode,
            eventType,
            subject,
            dedupKey || null,
            payload ? JSON.stringify(payload) : null,
          ]
        );
      } catch (err) {
        console.error('[Email Tracking Insert Error]:', err.message);
      }
    }
    return { success: false, reason: 'INVALID_EMAIL_FORMAT' };
  }

  // 1. Deduplication check (if dedupKey is provided)
  if (pool && dedupKey) {
    try {
      const [existing] = await pool.query(
        'SELECT id, status, sent_at FROM email_notification_tracking WHERE dedup_key = ?',
        [dedupKey]
      );
      if (existing.length > 0) {
        // If already SENT or QUEUED, prevent duplicate delivery
        if (existing[0].status === 'SENT' || existing[0].status === 'QUEUED') {
          console.log(`[Email Service] Duplicate suppressed: Event ${eventType} with dedup_key "${dedupKey}" already ${existing[0].status}.`);
          return {
            success: true,
            isDuplicate: true,
            trackingId: existing[0].id,
            status: existing[0].status,
          };
        }
      }
    } catch (err) {
      console.warn('[Email Deduplication Check Error]:', err.message);
    }
  }

  // 2. Insert Tracking Record as QUEUED
  let trackingId = null;
  if (pool) {
    try {
      const [insertRes] = await pool.query(
        `INSERT INTO email_notification_tracking
         (hospital_id, patient_id, appointment_id, follow_up_id, pharmacy_bill_id, consultation_bill_id,
          recipient_email, template_code, event_type, subject, dedup_key, status,
          payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'QUEUED', ?)
         ON DUPLICATE KEY UPDATE
           attempt_count = attempt_count + 1,
           last_attempt_at = NOW()`,
        [
          hospitalId,
          patientId,
          appointmentId,
          followUpId,
          pharmacyBillId,
          consultationBillId,
          recipientEmail,
          templateCode,
          eventType,
          subject,
          dedupKey || null,
          payload ? JSON.stringify(payload) : null,
        ]
      );
      trackingId = insertRes.insertId;
    } catch (err) {
      // If duplicate key collision on dedup_key, return existing
      if (err.code === 'ER_DUP_ENTRY') {
        console.log(`[Email Service] Dedup key conflict on insert (${dedupKey}). Email delivery suppressed.`);
        return { success: true, isDuplicate: true };
      }
      console.error('[Email Tracking Queue Error]:', err.message);
    }
  }

  // 3. Attempt Delivery
  const fromName = env.SMTP.FROM_NAME || 'Hospital Management System';
  const fromEmail = env.SMTP.FROM_EMAIL || 'notifications@hospital-system.com';
  const mailFrom = fromEmail.includes('<')
    ? fromEmail
    : `"${fromName}" <${fromEmail}>`;

  const mailOptions = {
    from: mailFrom,
    to: recipientEmail,
    subject,
    html,
    text: text || subject,
  };

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail(mailOptions);

    // Record in in-memory test log for test assertion
    recordSentMail({
      trackingId,
      to: recipientEmail,
      subject,
      eventType,
      dedupKey,
      hospitalId,
      patientId,
      appointmentId,
      followUpId,
      pharmacyBillId,
      info,
    });

    // Update tracking status to SENT
    if (pool && trackingId) {
      await pool.query(
        `UPDATE email_notification_tracking
         SET status = 'SENT', sent_at = NOW(), last_attempt_at = NOW(), error_message = NULL
         WHERE id = ?`,
        [trackingId]
      );
    }

    console.log(`[Email Service] Email sent successfully (${eventType}) to ${recipientEmail}`);
    return { success: true, messageId: info.messageId, trackingId };
  } catch (error) {
    console.error(`[Email Service] Delivery failed for ${eventType} to ${recipientEmail}:`, error.message);

    // Update tracking status to FAILED
    if (pool && trackingId) {
      try {
        await pool.query(
          `UPDATE email_notification_tracking
           SET status = 'FAILED', last_attempt_at = NOW(), error_message = ?
           WHERE id = ?`,
          [error.message || 'Unknown SMTP error', trackingId]
        );
      } catch (dbErr) {
        console.error('[Email Tracking Update Error]:', dbErr.message);
      }
    }

    return { success: false, error: error.message, trackingId };
  }
}

// ============================================================================
// EVENT-SPECIFIC TRIGGER HELPERS
// ============================================================================

/**
 * 1. Trigger Appointment Booking Email
 */
export async function triggerAppointmentBookedEmail(pool, appointmentId) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    const { subject, html } = templates.renderBookingConfirmationEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      appointment: {
        id: data.id,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        token_number: data.token_number,
        status: data.status,
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
    });

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType: 'APPOINTMENT_BOOKED',
      templateCode: 'APPOINTMENT_BOOKING_CONFIRMATION',
      dedupKey: `APPOINTMENT_BOOKED_${data.id}`,
      payload: { appointmentId: data.id, status: data.status },
    });
  } catch (error) {
    console.error('[Trigger Booking Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 2. Trigger Doctor Confirmation Email (Includes 30-min early arrival notice)
 */
export async function triggerAppointmentConfirmedEmail(pool, appointmentId) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    const { subject, html } = templates.renderDoctorConfirmationEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      appointment: {
        id: data.id,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        token_number: data.token_number,
        status: 'CONFIRMED',
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
    });

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType: 'APPOINTMENT_CONFIRMED',
      templateCode: 'APPOINTMENT_DOCTOR_CONFIRMATION',
      dedupKey: `APPOINTMENT_CONFIRMED_${data.id}`,
      payload: { appointmentId: data.id },
    });
  } catch (error) {
    console.error('[Trigger Confirmed Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 3. Trigger Appointment Cancellation Email (Automatic or Patient/Manual)
 */
export async function triggerAppointmentCancelledEmail(pool, appointmentId, reason = '', isAutoCancelled = false) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    const hospitalObj = {
      id: data.hospital_id,
      name: data.hospital_name,
      code: data.hospital_code,
      contact_email: data.contact_email,
      contact_phone: data.contact_phone,
      address_line1: data.address_line1,
      address_line2: data.address_line2,
      postal_code: data.postal_code,
    };

    const patientObj = {
      id: data.patient_id,
      first_name: data.first_name,
      last_name: data.last_name,
      uhid: data.uhid,
      email: data.patient_email,
    };

    const appObj = {
      id: data.id,
      appointment_date: data.appointment_date,
      appointment_time: data.appointment_time,
      token_number: data.token_number,
      cancellation_reason: reason || data.cancellation_reason,
    };

    const docObj = {
      name: data.doctor_name,
      specialization: data.doctor_specialization,
    };

    const deptObj = {
      name: data.department_name,
    };

    let emailPayload;
    const eventType = isAutoCancelled ? 'APPOINTMENT_AUTO_CANCELLED' : 'APPOINTMENT_CANCELLED';
    const templateCode = isAutoCancelled ? 'APPOINTMENT_AUTO_CANCELLATION' : 'APPOINTMENT_CANCELLATION';

    if (isAutoCancelled) {
      emailPayload = templates.renderAutoCancellationEmail({
        hospital: hospitalObj,
        patient: patientObj,
        appointment: appObj,
        doctor: docObj,
        department: deptObj,
      });
    } else {
      emailPayload = templates.renderPatientCancellationEmail({
        hospital: hospitalObj,
        patient: patientObj,
        appointment: appObj,
        doctor: docObj,
        department: deptObj,
        cancellationReason: reason,
      });
    }

    return await sendEmail(pool, {
      to: data.patient_email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType,
      templateCode,
      dedupKey: `${eventType}_${data.id}`,
      payload: { appointmentId: data.id, reason, isAutoCancelled },
    });
  } catch (error) {
    console.error('[Trigger Cancellation Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 4. Trigger Appointment Rescheduled Email
 */
export async function triggerAppointmentRescheduledEmail(pool, appointmentId, previousDate, previousTime) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    const { subject, html } = templates.renderRescheduledEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      appointment: {
        id: data.id,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        token_number: data.token_number,
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
      previousDate,
      previousTime,
    });

    const datePart = data.appointment_date instanceof Date ? data.appointment_date.toISOString().split('T')[0] : String(data.appointment_date).split('T')[0];
    const dedupKey = `APPOINTMENT_RESCHEDULED_${data.id}_${datePart}_${String(data.appointment_time).slice(0, 5)}`;

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType: 'APPOINTMENT_RESCHEDULED',
      templateCode: 'APPOINTMENT_RESCHEDULING',
      dedupKey,
      payload: { appointmentId: data.id, previousDate, previousTime },
    });
  } catch (error) {
    console.error('[Trigger Rescheduled Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 5. Trigger 24-Hour Appointment Reminder Email
 */
export async function triggerAppointmentReminderEmail(pool, appointmentId) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    // Cannot send reminder for cancelled, rejected, or completed appointments
    if (['CANCELLED', 'REJECTED', 'COMPLETED', 'ADMITTED'].includes(data.status)) {
      console.log(`[Email Service] Suppressed reminder for appointment #${data.id} with status ${data.status}`);
      return { success: false, reason: 'INVALID_STATUS_FOR_REMINDER' };
    }

    const { subject, html } = templates.renderReminderEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      appointment: {
        id: data.id,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        token_number: data.token_number,
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
    });

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType: 'APPOINTMENT_REMINDER',
      templateCode: 'APPOINTMENT_24H_REMINDER',
      dedupKey: `APPOINTMENT_REMINDER_${data.id}`,
      payload: { appointmentId: data.id },
    });
  } catch (error) {
    console.error('[Trigger Reminder Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 6. Trigger Appointment Completion Email
 */
export async function triggerAppointmentCompletedEmail(pool, appointmentId) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON a.hospital_id = h.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) return { success: false, message: 'Appointment not found' };
    const data = rows[0];

    // Must be COMPLETED
    if (data.status !== 'COMPLETED') {
      return { success: false, reason: 'APPOINTMENT_NOT_COMPLETED' };
    }

    const { subject, html } = templates.renderCompletionEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      appointment: {
        id: data.id,
        appointment_date: data.appointment_date,
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
    });

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      appointmentId: data.id,
      eventType: 'APPOINTMENT_COMPLETED',
      templateCode: 'APPOINTMENT_COMPLETION',
      dedupKey: `APPOINTMENT_COMPLETED_${data.id}`,
      payload: { appointmentId: data.id },
    });
  } catch (error) {
    console.error('[Trigger Completion Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 7. Trigger Follow-Up Appointment Notification Email
 */
export async function triggerFollowUpEmail(pool, followUpId) {
  try {
    const [rows] = await pool.query(
      `SELECT fu.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code,
              a_orig.id AS parent_app_id
       FROM follow_ups fu
       JOIN patients p ON fu.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN doctor_profiles dp ON fu.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       JOIN hospitals h ON fu.hospital_id = h.id
       LEFT JOIN appointments a_orig ON fu.original_appointment_id = a_orig.id
       WHERE fu.id = ?`,
      [followUpId]
    );

    if (rows.length === 0) return { success: false, message: 'Follow-up record not found' };
    const data = rows[0];

    const { subject, html } = templates.renderFollowUpEmail({
      hospital: {
        id: data.hospital_id,
        name: data.hospital_name,
        code: data.hospital_code,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        postal_code: data.postal_code,
      },
      patient: {
        id: data.patient_id,
        first_name: data.first_name,
        last_name: data.last_name,
        uhid: data.uhid,
        email: data.patient_email,
      },
      followUp: {
        id: data.id,
        follow_up_date: data.follow_up_date,
        follow_up_time: data.follow_up_time,
        notes: data.notes,
        original_appointment_id: data.parent_app_id,
      },
      parentAppointment: {
        id: data.parent_app_id,
      },
      doctor: {
        name: data.doctor_name,
        specialization: data.doctor_specialization,
      },
      department: {
        name: data.department_name,
      },
    });

    return await sendEmail(pool, {
      to: data.patient_email,
      subject,
      html,
      hospitalId: data.hospital_id,
      patientId: data.patient_id,
      followUpId: data.id,
      appointmentId: data.follow_up_appointment_id,
      eventType: 'FOLLOW_UP_CREATED',
      templateCode: 'FOLLOW_UP_NOTIFICATION',
      dedupKey: `FOLLOW_UP_CREATED_${data.id}`,
      payload: { followUpId: data.id, date: data.follow_up_date },
    });
  } catch (error) {
    console.error('[Trigger Follow-Up Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 8. Trigger Pharmacy Medicine Purchase Confirmation Email
 */
export async function triggerPharmacyPurchaseEmail(pool, billId) {
  try {
    const [billRows] = await pool.query(
      `SELECT pb.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       JOIN hospitals h ON pb.hospital_id = h.id
       WHERE pb.id = ?`,
      [billId]
    );

    if (billRows.length === 0) return { success: false, message: 'Pharmacy bill not found' };
    const bill = billRows[0];

    // Must be COMPLETED payment
    if (bill.payment_status !== 'COMPLETED') {
      return { success: false, reason: 'BILL_PAYMENT_NOT_COMPLETED' };
    }

    // Fetch line items
    const [items] = await pool.query(
      `SELECT pbi.*,
              m.brand_name,
              m.generic_name,
              CONCAT(m.brand_name, IF(m.generic_name IS NOT NULL AND m.generic_name != '', CONCAT(' (', m.generic_name, ')'), '')) AS medicine_name,
              m.strength
       FROM pharmacy_bill_items pbi
       JOIN medicines m ON pbi.medicine_id = m.id
       WHERE pbi.pharmacy_bill_id = ?`,
      [billId]
    );

    const { subject, html } = templates.renderPharmacyPurchaseEmail({
      hospital: {
        id: bill.hospital_id,
        name: bill.hospital_name,
        code: bill.hospital_code,
        contact_email: bill.contact_email,
        contact_phone: bill.contact_phone,
        address_line1: bill.address_line1,
        address_line2: bill.address_line2,
        postal_code: bill.postal_code,
      },
      patient: {
        id: bill.patient_id,
        first_name: bill.first_name,
        last_name: bill.last_name,
        uhid: bill.uhid,
        email: bill.patient_email,
      },
      bill: {
        id: bill.id,
        bill_number: bill.bill_number,
        bill_date: bill.bill_date,
        payment_method: bill.payment_method,
        subtotal: bill.subtotal,
        tax_amount: bill.tax_amount,
        discount_amount: bill.discount_amount,
        total_amount: bill.net_amount != null ? bill.net_amount : bill.total_amount,
      },
      items,
    });

    return await sendEmail(pool, {
      to: bill.patient_email,
      subject,
      html,
      hospitalId: bill.hospital_id,
      patientId: bill.patient_id,
      pharmacyBillId: bill.id,
      eventType: 'PHARMACY_PURCHASE',
      templateCode: 'PHARMACY_PURCHASE_CONFIRMATION',
      dedupKey: `PHARMACY_PURCHASE_${bill.id}`,
      payload: { billId: bill.id, billNumber: bill.bill_number, totalAmount: bill.net_amount != null ? bill.net_amount : bill.total_amount },
    });
  } catch (error) {
    console.error('[Trigger Pharmacy Purchase Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Triggers consultation payment receipt email to patient.
 * Triggered when a consultation bill's payment status transitions to COMPLETED
 * (either upon booking for UPI/GPay, or upon cashier/receptionist confirmation for Cash).
 */
export async function triggerConsultationPaymentEmail(pool, billId) {
  try {
    const [billRows] = await pool.query(
      `SELECT cb.*,
              p.first_name, p.last_name, p.uhid, COALESCE(p.email, u_pat.email) AS patient_email,
              CONCAT(d.first_name, ' ', d.last_name) AS doctor_name, dp.specialization AS doctor_specialization,
              a.appointment_date, a.appointment_time, a.token_number,
              h.name AS hospital_name, h.code AS hospital_code, h.contact_email, h.contact_phone,
              h.address_line1, h.address_line2, h.postal_code
       FROM consultation_bills cb
       JOIN patients p ON cb.patient_id = p.id
       LEFT JOIN users u_pat ON p.user_id = u_pat.id
       LEFT JOIN doctor_profiles dp ON cb.doctor_id = dp.id
       LEFT JOIN users d ON dp.user_id = d.id
       LEFT JOIN appointments a ON cb.appointment_id = a.id
       JOIN hospitals h ON cb.hospital_id = h.id
       WHERE cb.id = ?`,
      [billId]
    );

    if (billRows.length === 0) return { success: false, message: 'Consultation bill not found' };
    const bill = billRows[0];

    // Must be COMPLETED payment
    if (bill.payment_status !== 'COMPLETED') {
      return { success: false, reason: 'BILL_PAYMENT_NOT_COMPLETED' };
    }

    const { subject, html } = templates.renderConsultationBillPaidEmail({
      hospital: {
        id: bill.hospital_id,
        name: bill.hospital_name,
        code: bill.hospital_code,
        contact_email: bill.contact_email,
        contact_phone: bill.contact_phone,
        address_line1: bill.address_line1,
        address_line2: bill.address_line2,
        postal_code: bill.postal_code,
      },
      patient: {
        id: bill.patient_id,
        first_name: bill.first_name,
        last_name: bill.last_name,
        uhid: bill.uhid,
        email: bill.patient_email,
      },
      doctor: {
        id: bill.doctor_id,
        name: bill.doctor_name,
        specialization: bill.doctor_specialization,
      },
      bill: {
        id: bill.id,
        bill_number: bill.bill_number,
        bill_date: bill.bill_date,
        paid_at: bill.paid_at,
        created_at: bill.created_at,
        consultation_fee: bill.consultation_fee,
        discount_amount: bill.discount_amount,
        tax_amount: bill.tax_amount,
        total_amount: bill.total_amount,
        payment_method: bill.payment_method,
        payment_status: bill.payment_status,
        appointment_id: bill.appointment_id,
      },
      appointment: {
        id: bill.appointment_id,
        appointment_date: bill.appointment_date,
        appointment_time: bill.appointment_time,
        token_number: bill.token_number,
      },
    });

    return await sendEmail(pool, {
      to: bill.patient_email,
      subject,
      html,
      hospitalId: bill.hospital_id,
      patientId: bill.patient_id,
      appointmentId: bill.appointment_id,
      consultationBillId: bill.id,
      eventType: 'CONSULTATION_PAYMENT',
      templateCode: 'CONSULTATION_BILL_RECEIPT',
      dedupKey: `CONSULTATION_BILL_${bill.id}`,
      payload: {
        billId: bill.id,
        billNumber: bill.bill_number,
        totalAmount: bill.total_amount,
        paymentMethod: bill.payment_method,
        appointmentId: bill.appointment_id,
      },
    });
  } catch (error) {
    console.error('[Trigger Consultation Payment Email Error]:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 10. Trigger User Account Provisioning & Onboarding Email
 */
export async function triggerUserOnboardingEmail(pool, {
  userId,
  email,
  firstName,
  lastName,
  roleTitle,
  temporaryPassword,
  portalUrl,
  portalName,
  hospitalId,
  departmentName = null,
  specialization = null,
}) {
  try {
    let hospital = null;
    if (pool && hospitalId) {
      const [hospRows] = await pool.query('SELECT * FROM hospitals WHERE id = ?', [hospitalId]);
      if (hospRows.length > 0) hospital = hospRows[0];
    }

    const { subject, html } = templates.renderUserOnboardingEmail({
      hospital,
      user: { email, firstName, lastName },
      roleTitle,
      temporaryPassword,
      portalUrl,
      portalName,
      departmentName,
      specialization,
    });

    return await sendEmail(pool, {
      to: email,
      subject,
      html,
      hospitalId,
      eventType: 'USER_ONBOARDING',
      templateCode: 'USER_ACCOUNT_CREDENTIALS',
      dedupKey: `ONBOARDING_${userId}_${Date.now()}`,
      payload: { userId, email, roleTitle },
    });
  } catch (error) {
    console.error('[Trigger User Onboarding Email Error]:', error);
    return { success: false, error: error.message };
  }
}
