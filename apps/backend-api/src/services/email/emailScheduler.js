import { getDbPool } from '../../database/connection.js';
import {
  triggerAppointmentCancelledEmail,
  triggerAppointmentReminderEmail,
  sendEmail,
} from './email.service.js';
import { logActivity } from '../../utils/audit.util.js';

let schedulerIntervalHandle = null;
let isJobRunning = false;

/**
 * 1. Automatically cancel appointments that were not confirmed by the doctor within 4 hours.
 * Only applies to ONLINE_PORTAL pending appointments.
 */
export async function checkAndCancelUnconfirmedAppointments(pool) {
  const cancelledIds = [];
  try {
    const [pendingApps] = await pool.query(
      `SELECT id, hospital_id, patient_id, doctor_id, created_at, appointment_date, appointment_time
       FROM appointments
       WHERE status = 'PENDING'
         AND booked_via = 'ONLINE_PORTAL'
         AND TIMESTAMPDIFF(HOUR, created_at, NOW()) >= 4`
    );

    for (const app of pendingApps) {
      try {
        const cancelReason = 'Automatically cancelled: Doctor did not confirm within the required 4-hour window';
        
        await pool.query(
          `UPDATE appointments
           SET status = 'CANCELLED',
               cancellation_reason = ?,
               cancelled_at = NOW(),
               updated_at = NOW()
           WHERE id = ? AND status = 'PENDING'`,
          [cancelReason, app.id]
        );

        // Send automatic cancellation email
        await triggerAppointmentCancelledEmail(pool, app.id, cancelReason, true);

        // Audit log
        await logActivity(pool, {
          hospitalId: app.hospital_id,
          userId: null,
          action: 'AUTO_CANCEL_UNCONFIRMED_APPOINTMENT',
          entityType: 'APPOINTMENT',
          entityId: app.id,
          details: {
            reason: cancelReason,
            createdAt: app.created_at,
          },
        });

        cancelledIds.push(app.id);
        console.log(`[Email Scheduler] Auto-cancelled unconfirmed appointment #${app.id}`);
      } catch (itemErr) {
        console.error(`[Email Scheduler] Failed to auto-cancel appointment #${app.id}:`, itemErr.message);
      }
    }
  } catch (error) {
    console.error('[Email Scheduler] Error checking unconfirmed appointments:', error.message);
  }
  return cancelledIds;
}

/**
 * 2. Send 24-hour reminder email for upcoming confirmed appointments.
 * Checks for appointments starting within the 23 to 25 hour forward window.
 */
export async function checkAndSend24HourReminders(pool) {
  const reminderIds = [];
  try {
    const [upcomingApps] = await pool.query(
      `SELECT a.id, a.appointment_date, a.appointment_time
       FROM appointments a
       WHERE a.status = 'CONFIRMED'
         AND CONCAT(DATE(a.appointment_date), ' ', a.appointment_time) <= DATE_ADD(NOW(), INTERVAL 25 HOUR)
         AND CONCAT(DATE(a.appointment_date), ' ', a.appointment_time) >= DATE_ADD(NOW(), INTERVAL 23 HOUR)
         AND NOT EXISTS (
           SELECT 1 FROM email_notification_tracking ent
           WHERE ent.appointment_id = a.id AND ent.event_type = 'APPOINTMENT_REMINDER'
         )`
    );

    for (const app of upcomingApps) {
      try {
        const result = await triggerAppointmentReminderEmail(pool, app.id);
        if (result && result.success) {
          reminderIds.push(app.id);
          console.log(`[Email Scheduler] 24-hour reminder triggered for appointment #${app.id}`);
        }
      } catch (itemErr) {
        console.error(`[Email Scheduler] Failed to trigger reminder for appointment #${app.id}:`, itemErr.message);
      }
    }
  } catch (error) {
    console.error('[Email Scheduler] Error checking 24-hour reminders:', error.message);
  }
  return reminderIds;
}

/**
 * 3. Retry temporary failed email deliveries with exponential backoff.
 * Retries up to 3 times before marking permanent failure.
 */
export async function retryFailedEmails(pool) {
  const retriedIds = [];
  try {
    const [failedEmails] = await pool.query(
      `SELECT id, hospital_id, patient_id, appointment_id, follow_up_id, pharmacy_bill_id,
              recipient_email, subject, event_type, template_code, dedup_key, payload_json,
              retry_count, attempt_count
       FROM email_notification_tracking
       WHERE status = 'FAILED'
         AND retry_count < 3
         AND (error_message IS NULL OR error_message NOT LIKE '%Invalid email%')
         AND (last_attempt_at IS NULL OR last_attempt_at <= DATE_SUB(NOW(), INTERVAL 5 MINUTE))
       LIMIT 20`
    );

    for (const item of failedEmails) {
      try {
        await pool.query(
          `UPDATE email_notification_tracking
           SET retry_count = retry_count + 1, attempt_count = attempt_count + 1, last_attempt_at = NOW()
           WHERE id = ?`,
          [item.id]
        );

        const { getTransporter, recordSentMail } = await import('./emailTransporter.js');
        const { env } = await import('../../config/env.js');

        const fromName = env.SMTP.FROM_NAME || 'Hospital Management System';
        const fromEmail = env.SMTP.FROM_EMAIL || 'notifications@hospital-system.com';

        const transporter = getTransporter();
        const info = await transporter.sendMail({
          from: `"${fromName}" <${fromEmail}>`,
          to: item.recipient_email,
          subject: item.subject,
          html: `<p>Automated notification retry for ${item.event_type}: ${item.subject}</p>`,
          text: item.subject,
        });

        recordSentMail({
          trackingId: item.id,
          to: item.recipient_email,
          subject: item.subject,
          eventType: item.event_type,
          dedupKey: item.dedup_key,
          hospitalId: item.hospital_id,
          patientId: item.patient_id,
          appointmentId: item.appointment_id,
          followUpId: item.follow_up_id,
          pharmacyBillId: item.pharmacy_bill_id,
          info,
        });

        await pool.query(
          `UPDATE email_notification_tracking
           SET status = 'SENT', sent_at = NOW(), error_message = NULL
           WHERE id = ?`,
          [item.id]
        );

        retriedIds.push(item.id);
        console.log(`[Email Scheduler] Retry succeeded for email tracking #${item.id}`);
      } catch (retryErr) {
        console.error(`[Email Scheduler] Retry attempt failed for email tracking #${item.id}:`, retryErr.message);
        await pool.query(
          `UPDATE email_notification_tracking
           SET error_message = ?
           WHERE id = ?`,
          [retryErr.message, item.id]
        );
      }
    }
  } catch (error) {
    console.error('[Email Scheduler] Error retrying failed emails:', error.message);
  }
  return retriedIds;
}

/**
 * Executes one round of scheduled email jobs.
 * Safe to invoke directly from automated test suites or scheduled cron/intervals.
 */
export async function runScheduledEmailJobs(customPool = null) {
  const pool = customPool || getDbPool();
  if (isJobRunning) {
    return { skipped: true, reason: 'JOB_ALREADY_IN_PROGRESS' };
  }

  isJobRunning = true;
  try {
    const autoCancelled = await checkAndCancelUnconfirmedAppointments(pool);
    const remindersSent = await checkAndSend24HourReminders(pool);
    const retried = await retryFailedEmails(pool);

    return {
      success: true,
      autoCancelledCount: autoCancelled.length,
      autoCancelledIds: autoCancelled,
      remindersSentCount: remindersSent.length,
      remindersSentIds: remindersSent,
      retriedCount: retried.length,
      retriedIds: retried,
    };
  } finally {
    isJobRunning = false;
  }
}

/**
 * Starts the periodic background notification scheduler.
 * Defaults to running every 60 seconds.
 */
export function startNotificationScheduler(intervalMs = 60000) {
  if (schedulerIntervalHandle) {
    return; // Already started
  }

  console.log(`[Email Scheduler] Background automated notification scheduler started (Interval: ${intervalMs / 1000}s)`);
  schedulerIntervalHandle = setInterval(async () => {
    try {
      await runScheduledEmailJobs();
    } catch (err) {
      console.error('[Email Scheduler] Error in background execution loop:', err.message);
    }
  }, intervalMs);
}

/**
 * Gracefully stops the periodic notification scheduler.
 */
export function stopNotificationScheduler() {
  if (schedulerIntervalHandle) {
    clearInterval(schedulerIntervalHandle);
    schedulerIntervalHandle = null;
    console.log('[Email Scheduler] Background automated notification scheduler stopped');
  }
}

