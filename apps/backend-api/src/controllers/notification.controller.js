import { getDbPool } from '../database/connection.js';
import { env } from '../config/env.js';
import { verifySmtpConnection } from '../services/email/emailTransporter.js';
import {
  triggerAppointmentBookedEmail,
  triggerAppointmentConfirmedEmail,
  triggerAppointmentCancelledEmail,
  triggerAppointmentRescheduledEmail,
  triggerAppointmentReminderEmail,
  triggerAppointmentCompletedEmail,
  triggerFollowUpEmail,
  triggerPharmacyPurchaseEmail,
} from '../services/email/email.service.js';

/**
 * GET /api/notifications/emails
 * Lists outbound email notification records with tenant isolation.
 * Allowed roles: SUPER_ADMIN, HOSPITAL_ADMIN
 */
export async function getEmailNotifications(req, res) {
  try {
    const {
      status = 'ALL',
      eventType = 'ALL',
      search = '',
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();
    const whereConditions = [];
    const queryParams = [];

    // Tenant Isolation
    if (req.user.role === 'HOSPITAL_ADMIN' || req.user.role === 'STAFF') {
      if (!req.user.hospitalId) {
        return res.status(403).json({ success: false, message: 'Hospital context required' });
      }
      whereConditions.push('ent.hospital_id = ?');
      queryParams.push(req.user.hospitalId);
    } else if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, message: 'Unauthorized role for notification audit logs' });
    }

    // Status Filter
    if (status && status !== 'ALL') {
      whereConditions.push('ent.status = ?');
      queryParams.push(status.toUpperCase());
    }

    // Event Type Filter
    if (eventType && eventType !== 'ALL') {
      whereConditions.push('ent.event_type = ?');
      queryParams.push(eventType.toUpperCase());
    }

    // Search by recipient email or subject
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push('(ent.recipient_email LIKE ? OR ent.subject LIKE ?)');
      queryParams.push(term, term);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Total Count
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM email_notification_tracking ent
       ${whereClause}`,
      queryParams
    );
    const total = countRows[0]?.total || 0;

    // Paginated Rows
    const [rows] = await pool.query(
      `SELECT ent.id,
              ent.hospital_id,
              ent.patient_id,
              ent.appointment_id,
              ent.follow_up_id,
              ent.pharmacy_bill_id,
              ent.recipient_email,
              ent.template_code,
              ent.event_type,
              ent.subject,
              ent.dedup_key,
              ent.status,
              ent.attempt_count,
              ent.retry_count,
              ent.last_attempt_at,
              ent.error_message,
              ent.sent_at,
              ent.created_at,
              h.name AS hospital_name,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid
       FROM email_notification_tracking ent
       LEFT JOIN hospitals h ON ent.hospital_id = h.id
       LEFT JOIN patients p ON ent.patient_id = p.id
       ${whereClause}
       ORDER BY ent.id DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        notifications: rows,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Email notification records retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Email Notifications Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve email notifications' });
  }
}

/**
 * GET /api/notifications/emails/:id
 * Retrieves details of a single email notification record.
 */
export async function getEmailNotificationById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT ent.*,
              h.name AS hospital_name,
              h.code AS hospital_code,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid
       FROM email_notification_tracking ent
       LEFT JOIN hospitals h ON ent.hospital_id = h.id
       LEFT JOIN patients p ON ent.patient_id = p.id
       WHERE ent.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Email notification record not found' });
    }

    const item = rows[0];

    // Hospital tenant boundary check
    if (req.user.role === 'HOSPITAL_ADMIN' && item.hospital_id !== req.user.hospitalId) {
      return res.status(404).json({ success: false, message: 'Email notification not found in your hospital' });
    }

    return res.status(200).json({
      success: true,
      data: item,
      message: 'Email notification details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Email Notification By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve email notification details' });
  }
}

/**
 * POST /api/notifications/emails/:id/retry
 * Manually retries a failed email notification.
 */
export async function retryEmailNotification(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      'SELECT * FROM email_notification_tracking WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Email notification record not found' });
    }

    const item = rows[0];

    if (req.user.role === 'HOSPITAL_ADMIN' && item.hospital_id !== req.user.hospitalId) {
      return res.status(404).json({ success: false, message: 'Email notification not found in your hospital' });
    }

    // Attempt re-trigger based on event type
    let result = { success: false };
    if (item.appointment_id) {
      switch (item.event_type) {
        case 'APPOINTMENT_BOOKED':
          result = await triggerAppointmentBookedEmail(pool, item.appointment_id);
          break;
        case 'APPOINTMENT_CONFIRMED':
          result = await triggerAppointmentConfirmedEmail(pool, item.appointment_id);
          break;
        case 'APPOINTMENT_CANCELLED':
        case 'APPOINTMENT_AUTO_CANCELLED':
          result = await triggerAppointmentCancelledEmail(
            pool,
            item.appointment_id,
            'Retried by admin',
            item.event_type === 'APPOINTMENT_AUTO_CANCELLED'
          );
          break;
        case 'APPOINTMENT_REMINDER':
          result = await triggerAppointmentReminderEmail(pool, item.appointment_id);
          break;
        case 'APPOINTMENT_COMPLETED':
          result = await triggerAppointmentCompletedEmail(pool, item.appointment_id);
          break;
        default:
          break;
      }
    } else if (item.follow_up_id) {
      result = await triggerFollowUpEmail(pool, item.follow_up_id);
    } else if (item.pharmacy_bill_id) {
      result = await triggerPharmacyPurchaseEmail(pool, item.pharmacy_bill_id);
    }

    return res.status(200).json({
      success: true,
      data: result,
      message: result.success ? 'Email resent successfully' : 'Email retry attempted',
    });
  } catch (error) {
    console.error('[Retry Email Notification Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retry email notification' });
  }
}

/**
 * GET /api/notifications/smtp-status
 * Checks SMTP configuration and connection status without exposing passwords.
 * Allowed roles: SUPER_ADMIN, HOSPITAL_ADMIN
 */
export async function getSmtpStatus(req, res) {
  try {
    const connectionTest = await verifySmtpConnection();

    return res.status(200).json({
      success: true,
      data: {
        configured: Boolean(env.SMTP.HOST && env.SMTP.PORT),
        host: env.SMTP.HOST,
        port: env.SMTP.PORT,
        secure: env.SMTP.SECURE,
        fromEmail: env.SMTP.FROM_EMAIL,
        fromName: env.SMTP.FROM_NAME,
        hasAuthUser: Boolean(env.SMTP.USER),
        connection: connectionTest,
      },
      message: 'SMTP status retrieved successfully',
    });
  } catch (error) {
    console.error('[Get SMTP Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to check SMTP status' });
  }
}
