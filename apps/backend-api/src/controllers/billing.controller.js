import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';
import { triggerConsultationPaymentEmail } from '../services/email/email.service.js';

const VALID_PAYMENT_METHODS = ['CASH', 'UPI_GPAY', 'RAZORPAY'];
const VALID_PAYMENT_STATUSES = ['PENDING', 'COMPLETED'];

/**
 * Helper to resolve hospital context and role-specific entity IDs
 */
async function resolveUserContext(pool, user) {
  let hospitalId = user.hospitalId || user.hospital_id || null;
  let doctorId = null;
  let patientId = null;

  if (user.role === 'DOCTOR') {
    const [dp] = await pool.query('SELECT id, hospital_id FROM doctor_profiles WHERE user_id = ?', [user.id]);
    if (dp.length > 0) {
      doctorId = dp[0].id;
      hospitalId = hospitalId || dp[0].hospital_id;
    }
  } else if (user.role === 'PATIENT') {
    const [p] = await pool.query('SELECT id, hospital_id FROM patients WHERE user_id = ?', [user.id]);
    if (p.length > 0) {
      patientId = p[0].id;
      hospitalId = hospitalId || p[0].hospital_id;
    }
  } else if (user.role === 'STAFF') {
    const [sp] = await pool.query('SELECT hospital_id FROM hospital_staff_profiles WHERE user_id = ?', [user.id]);
    if (sp.length > 0) {
      hospitalId = hospitalId || sp[0].hospital_id;
    }
  }

  return { hospitalId, doctorId, patientId };
}

/**
 * Check if the staff member is authorized to confirm cash payments.
 * Receptionists, cashiers, billing clerks, and hospital admins are authorized.
 * Doctors, patients, pharmacists, and lab technicians are forbidden.
 */
async function canUserConfirmCashPayment(pool, user) {
  if (user.role === 'SUPER_ADMIN' || user.role === 'HOSPITAL_ADMIN') return true;
  if (user.role === 'DOCTOR' || user.role === 'PATIENT') return false;

  if (user.role === 'STAFF') {
    const [rows] = await pool.query(
      `SELECT sp.staff_type, gd.code AS designation_code
       FROM hospital_staff_profiles sp
       LEFT JOIN hospital_designations hd ON sp.designation_id = hd.id
       LEFT JOIN global_designations gd ON hd.global_designation_id = gd.id
       WHERE sp.user_id = ?`,
      [user.id]
    );
    if (rows.length === 0) return true;
    const staff = rows[0];
    if (['PHARMACIST', 'LAB_TECHNICIAN'].includes(staff.staff_type)) return false;
    if (['CHIEF_PHARMACIST', 'DISPENSING_PHARMACIST', 'SR_LAB_TECH', 'LAB_TECHNICIAN'].includes(staff.designation_code)) return false;
    return true;
  }
  return false;
}

/**
 * GET /api/consultation-bills
 * List consultation bills with filters, tenant isolation, and patient privacy protection.
 */
export async function getConsultationBills(req, res) {
  try {
    const pool = getDbPool();
    const context = await resolveUserContext(pool, req.user);

    const {
      paymentStatus,
      paymentMethod,
      doctorId,
      dateFrom,
      dateTo,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    const params = [];

    // 1. Tenant Isolation
    if (context.hospitalId) {
      conditions.push('cb.hospital_id = ?');
      params.push(context.hospitalId);
    } else if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // 2. Role-Based Scoping & Privacy Protection
    if (req.user.role === 'PATIENT') {
      if (!context.patientId) {
        return res.status(200).json({
          success: true,
          data: { bills: [], total: 0, page: pageNum, totalPages: 0, metrics: { totalBills: 0, completedBills: 0, pendingBills: 0, totalCollectedAmount: 0, pendingAmount: 0 } },
        });
      }
      conditions.push('cb.patient_id = ?');
      params.push(context.patientId);

      // MANDATORY PRIVACY RULE: Patients must NEVER see pending cash consultation bills
      conditions.push("cb.payment_status = 'COMPLETED'");
    } else if (req.user.role === 'DOCTOR') {
      if (!context.doctorId) {
        return res.status(200).json({
          success: true,
          data: { bills: [], total: 0, page: pageNum, totalPages: 0, metrics: { totalBills: 0, completedBills: 0, pendingBills: 0, totalCollectedAmount: 0, pendingAmount: 0 } },
        });
      }
      // Doctors see only bills for their own appointments
      conditions.push('cb.doctor_id = ?');
      params.push(context.doctorId);
    } else if (doctorId) {
      conditions.push('cb.doctor_id = ?');
      params.push(parseInt(doctorId, 10));
    }

    // 3. Status Filter (ignored for Patient since always forced to COMPLETED)
    if (req.user.role !== 'PATIENT' && paymentStatus && paymentStatus.toUpperCase() !== 'ALL') {
      const pStatus = paymentStatus.toUpperCase();
      if (VALID_PAYMENT_STATUSES.includes(pStatus)) {
        conditions.push('cb.payment_status = ?');
        params.push(pStatus);
      }
    }

    // 4. Method Filter
    if (paymentMethod && paymentMethod.toUpperCase() !== 'ALL') {
      const pMethod = paymentMethod.toUpperCase();
      if (VALID_PAYMENT_METHODS.includes(pMethod)) {
        conditions.push('cb.payment_method = ?');
        params.push(pMethod);
      }
    }

    // 5. Date Range Filters
    if (dateFrom) {
      conditions.push('cb.bill_date >= ?');
      params.push(dateFrom);
    }
    if (dateTo) {
      conditions.push('cb.bill_date <= ?');
      params.push(dateTo);
    }

    // 6. Search Filter
    if (search && search.trim()) {
      const s = `%${search.trim()}%`;
      conditions.push('(cb.bill_number LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR p.uhid LIKE ? OR d.first_name LIKE ? OR d.last_name LIKE ?)');
      params.push(s, s, s, s, s, s);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Calculate aggregated summary metrics for the scoped tenant
    let metrics = {
      totalBills: 0,
      completedBills: 0,
      pendingBills: 0,
      totalCollectedAmount: 0,
      pendingAmount: 0,
    };

    if (context.hospitalId && req.user.role !== 'PATIENT') {
      const [metricRows] = await pool.query(
        `SELECT
           COUNT(*) AS totalBills,
           SUM(CASE WHEN cb.payment_status = 'COMPLETED' THEN 1 ELSE 0 END) AS completedBills,
           SUM(CASE WHEN cb.payment_status = 'PENDING' THEN 1 ELSE 0 END) AS pendingBills,
           COALESCE(SUM(CASE WHEN cb.payment_status = 'COMPLETED' THEN cb.total_amount ELSE 0 END), 0) AS totalCollectedAmount,
           COALESCE(SUM(CASE WHEN cb.payment_status = 'PENDING' THEN cb.total_amount ELSE 0 END), 0) AS pendingAmount
         FROM consultation_bills cb
         WHERE cb.hospital_id = ? ${req.user.role === 'DOCTOR' && context.doctorId ? 'AND cb.doctor_id = ' + context.doctorId : ''}`,
        [context.hospitalId]
      );
      if (metricRows.length > 0) {
        metrics = {
          totalBills: parseInt(metricRows[0].totalBills || 0, 10),
          completedBills: parseInt(metricRows[0].completedBills || 0, 10),
          pendingBills: parseInt(metricRows[0].pendingBills || 0, 10),
          totalCollectedAmount: parseFloat(metricRows[0].totalCollectedAmount || 0),
          pendingAmount: parseFloat(metricRows[0].pendingAmount || 0),
        };
      }
    }

    // Count Total Matching Records
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM consultation_bills cb
       JOIN patients p ON cb.patient_id = p.id
       JOIN doctor_profiles dp ON cb.doctor_id = dp.id
       JOIN users d ON dp.user_id = d.id
       ${whereClause}`,
      params
    );
    const totalRecords = countRows[0]?.total || 0;

    // Fetch Paginated Bill Records
    const [rows] = await pool.query(
      `SELECT
         cb.id,
         cb.hospital_id,
         cb.appointment_id,
         cb.patient_id,
         cb.doctor_id,
         cb.bill_number,
         cb.bill_date,
         cb.consultation_fee,
         cb.discount_amount,
         cb.tax_amount,
         cb.total_amount,
         cb.payment_method,
         cb.payment_status,
         cb.transaction_reference,
         cb.paid_at,
         cb.billed_by,
         cb.received_by,
         cb.created_at,
         cb.updated_at,
         -- Patient Information
         p.uhid AS patient_uhid,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         p.phone AS patient_phone,
         p.email AS patient_email,
         p.gender AS patient_gender,
         p.date_of_birth AS patient_dob,
         -- Doctor Information
         CONCAT(d.first_name, ' ', d.last_name) AS doctor_name,
         dp.specialization AS doctor_specialization,
         COALESCE(hd.custom_name, gd.name) AS department_name,
         -- Appointment Information
         a.appointment_date,
         a.appointment_time,
         a.token_number,
         a.status AS appointment_status,
         a.appointment_type,
         -- Hospital Information
         h.name AS hospital_name,
         h.code AS hospital_code,
         -- Payment Receiver Information
         CONCAT(u_rec.first_name, ' ', u_rec.last_name) AS received_by_name,
         r_rec.code AS received_by_role
       FROM consultation_bills cb
       JOIN patients p ON cb.patient_id = p.id
       JOIN doctor_profiles dp ON cb.doctor_id = dp.id
       JOIN users d ON dp.user_id = d.id
       LEFT JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN appointments a ON cb.appointment_id = a.id
       LEFT JOIN hospitals h ON cb.hospital_id = h.id
       LEFT JOIN users u_rec ON cb.received_by = u_rec.id
       LEFT JOIN roles r_rec ON u_rec.role_id = r_rec.id
       ${whereClause}
       ORDER BY cb.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        bills: rows,
        total: totalRecords,
        page: pageNum,
        totalPages: Math.ceil(totalRecords / limitNum),
        metrics,
      },
    });
  } catch (error) {
    console.error('[Get Consultation Bills Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve consultation bills' });
  }
}

/**
 * GET /api/consultation-bills/my-bills
 * Patient Portal convenience endpoint: Strictly retrieves completed consultation bills for logged-in patient.
 */
export async function getPatientConsultationBills(req, res) {
  try {
    const pool = getDbPool();
    const context = await resolveUserContext(pool, req.user);

    if (!context.patientId) {
      return res.status(200).json({
        success: true,
        data: { bills: [], total: 0 },
      });
    }

    const { status, includePending } = req.query;
    let statusFilter = "cb.payment_status = 'COMPLETED'";
    if (status === 'PENDING') {
      statusFilter = "cb.payment_status = 'PENDING'";
    } else if (status === 'ALL' || includePending === 'true') {
      statusFilter = "cb.payment_status IN ('COMPLETED', 'PENDING')";
    }

    const [rows] = await pool.query(
      `SELECT
         cb.id,
         cb.hospital_id,
         cb.appointment_id,
         cb.bill_number,
         cb.bill_date,
         cb.consultation_fee,
         cb.discount_amount,
         cb.tax_amount,
         cb.total_amount,
         cb.payment_method,
         cb.payment_status,
         cb.transaction_reference,
         cb.paid_at,
         cb.created_at,
         -- Doctor details
         CONCAT(d.first_name, ' ', d.last_name) AS doctor_name,
         dp.specialization AS doctor_specialization,
         COALESCE(hd.custom_name, gd.name) AS department_name,
         -- Appointment details
         a.appointment_date,
         a.appointment_time,
         a.token_number,
         a.status AS appointment_status,
         a.appointment_type,
         -- Hospital details
         h.name AS hospital_name,
         h.code AS hospital_code,
         h.contact_phone AS hospital_phone,
         h.contact_email AS hospital_email,
         h.address_line1 AS hospital_address_line1,
         h.address_line2 AS hospital_address_line2,
         h.postal_code AS hospital_postal_code,
         -- Receiver
         CONCAT(u_rec.first_name, ' ', u_rec.last_name) AS received_by_name
       FROM consultation_bills cb
       JOIN doctor_profiles dp ON cb.doctor_id = dp.id
       JOIN users d ON dp.user_id = d.id
       LEFT JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN appointments a ON cb.appointment_id = a.id
       LEFT JOIN hospitals h ON cb.hospital_id = h.id
       LEFT JOIN users u_rec ON cb.received_by = u_rec.id
       WHERE cb.patient_id = ? AND ${statusFilter}
       ORDER BY cb.bill_date DESC, cb.id DESC`,
      [context.patientId]
    );

    return res.status(200).json({
      success: true,
      data: {
        bills: rows,
        total: rows.length,
      },
    });
  } catch (error) {
    console.error('[Get Patient Consultation Bills Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve patient consultation bills' });
  }
}

/**
 * GET /api/consultation-bills/:id
 * Retrieve single consultation bill details with strict multi-tenant and patient privacy protection.
 */
export async function getConsultationBillById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const context = await resolveUserContext(pool, req.user);

    const [rows] = await pool.query(
      `SELECT
         cb.*,
         -- Patient Information
         p.uhid AS patient_uhid,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         p.phone AS patient_phone,
         p.email AS patient_email,
         p.gender AS patient_gender,
         p.date_of_birth AS patient_dob,
         p.address AS patient_address,
         -- Doctor Information
         CONCAT(d.first_name, ' ', d.last_name) AS doctor_name,
         dp.specialization AS doctor_specialization,
         COALESCE(hd.custom_name, gd.name) AS department_name,
         -- Appointment Information
         a.appointment_date,
         a.appointment_time,
         a.token_number,
         a.status AS appointment_status,
         a.appointment_type,
         a.reason_for_visit,
         -- Hospital Information
         h.name AS hospital_name,
         h.code AS hospital_code,
         h.contact_phone AS hospital_phone,
         h.contact_email AS hospital_email,
         h.address_line1 AS hospital_address_line1,
         h.address_line2 AS hospital_address_line2,
         h.postal_code AS hospital_postal_code,
         -- Receiver / Billed by Users
         CONCAT(u_bill.first_name, ' ', u_bill.last_name) AS billed_by_name,
         CONCAT(u_rec.first_name, ' ', u_rec.last_name) AS received_by_name,
         r_rec.code AS received_by_role
       FROM consultation_bills cb
       JOIN patients p ON cb.patient_id = p.id
       JOIN doctor_profiles dp ON cb.doctor_id = dp.id
       JOIN users d ON dp.user_id = d.id
       LEFT JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN appointments a ON cb.appointment_id = a.id
       LEFT JOIN hospitals h ON cb.hospital_id = h.id
       LEFT JOIN users u_bill ON cb.billed_by = u_bill.id
       LEFT JOIN users u_rec ON cb.received_by = u_rec.id
       LEFT JOIN roles r_rec ON u_rec.role_id = r_rec.id
       WHERE cb.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Consultation bill not found' });
    }

    const bill = rows[0];

    // Multi-tenant check
    if (context.hospitalId && bill.hospital_id !== context.hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(404).json({ success: false, message: 'Consultation bill not found in your hospital' });
    }

    // Role-specific authorization
    if (req.user.role === 'PATIENT') {
      if (bill.patient_id !== context.patientId) {
        return res.status(403).json({ success: false, message: 'Access denied to this consultation bill' });
      }
      // CRITICAL PRIVACY MANDATE: Patients must NEVER see pending cash consultation bills
      if (bill.payment_status !== 'COMPLETED') {
        return res.status(403).json({
          success: false,
          code: 'PENDING_CASH_BILL_HIDDEN',
          message: 'This consultation bill is currently pending cash payment confirmation at the reception counter and is not yet available to view.',
        });
      }
    } else if (req.user.role === 'DOCTOR') {
      if (bill.doctor_id !== context.doctorId) {
        return res.status(403).json({ success: false, message: 'Access denied: You are not the assigned doctor for this bill' });
      }
    }

    return res.status(200).json({
      success: true,
      data: bill,
    });
  } catch (error) {
    console.error('[Get Consultation Bill By ID Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve consultation bill details' });
  }
}

/**
 * GET /api/consultation-bills/appointment/:appointmentId
 * Retrieve consultation bill by associated appointment ID.
 */
export async function getConsultationBillByAppointmentId(req, res) {
  try {
    const { appointmentId } = req.params;
    const pool = getDbPool();
    const context = await resolveUserContext(pool, req.user);

    const [rows] = await pool.query(
      'SELECT id FROM consultation_bills WHERE appointment_id = ?',
      [appointmentId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No consultation bill found for this appointment' });
    }

    // Forward to getConsultationBillById
    req.params.id = rows[0].id;
    return getConsultationBillById(req, res);
  } catch (error) {
    console.error('[Get Consultation Bill By Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve consultation bill for appointment' });
  }
}

/**
 * PATCH /api/consultation-bills/:id/confirm-payment
 * Confirm receipt of cash payment for a consultation bill.
 * Authorized for HOSPITAL_ADMIN and STAFF (Receptionists, Cashiers).
 * Strictly forbidden for DOCTOR and PATIENT.
 */
export async function confirmCashPayment(req, res) {
  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    const { id } = req.params;
    const { transactionReference, paymentMethod = 'CASH' } = req.body;

    // 1. Role Authorization Check
    if (req.user.role === 'DOCTOR') {
      conn.release();
      return res.status(403).json({
        success: false,
        message: 'Doctors are not authorized to confirm or modify consultation fee payments',
      });
    }

    if (req.user.role === 'PATIENT') {
      conn.release();
      return res.status(403).json({
        success: false,
        message: 'Patients cannot self-confirm cash payments',
      });
    }

    const isAuthorized = await canUserConfirmCashPayment(pool, req.user);
    if (!isAuthorized) {
      conn.release();
      return res.status(403).json({
        success: false,
        message: 'Your staff role is not authorized to confirm cash payments (Receptionist/Cashier/Admin required)',
      });
    }

    const context = await resolveUserContext(pool, req.user);

    // 2. Fetch Existing Bill with Exclusive Lock
    await conn.beginTransaction();

    const [billRows] = await conn.query(
      `SELECT cb.*, h.code AS hospital_code, h.name AS hospital_name
       FROM consultation_bills cb
       JOIN hospitals h ON cb.hospital_id = h.id
       WHERE cb.id = ?
       FOR UPDATE`,
      [id]
    );

    if (billRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'Consultation bill not found' });
    }

    const bill = billRows[0];

    // 3. Multi-Tenant Check
    if (context.hospitalId && bill.hospital_id !== context.hospitalId && req.user.role !== 'SUPER_ADMIN') {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'Consultation bill not found in your hospital' });
    }

    // 4. Idempotency Check: Reject already completed payments
    if (bill.payment_status === 'COMPLETED') {
      await conn.rollback();
      conn.release();
      return res.status(400).json({
        success: false,
        code: 'PAYMENT_ALREADY_COMPLETED',
        message: 'This consultation bill has already been marked as COMPLETED and paid',
        data: {
          billId: bill.id,
          billNumber: bill.bill_number,
          paidAt: bill.paid_at,
          paymentStatus: bill.payment_status,
        },
      });
    }

    // 5. Update Consultation Bill to COMPLETED
    const pMethod = VALID_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'CASH';
    const txnRef = transactionReference ? String(transactionReference).trim() : null;
    const paidAt = new Date();

    await conn.query(
      `UPDATE consultation_bills
       SET payment_status = 'COMPLETED',
           payment_method = ?,
           transaction_reference = ?,
           paid_at = ?,
           received_by = ?,
           billed_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [
        pMethod,
        txnRef,
        paidAt,
        req.user.id,
        req.user.id,
        bill.id,
      ]
    );

    // 6. Audit Log
    await logActivity(conn, {
      hospitalId: bill.hospital_id,
      userId: req.user.id,
      action: 'CONFIRM_CONSULTATION_CASH_PAYMENT',
      entityType: 'CONSULTATION_BILL',
      entityId: bill.id,
      details: {
        billId: bill.id,
        billNumber: bill.bill_number,
        appointmentId: bill.appointment_id,
        patientId: bill.patient_id,
        totalAmount: bill.total_amount,
        paymentMethod: pMethod,
        previousStatus: bill.payment_status,
        newStatus: 'COMPLETED',
        transactionReference: txnRef,
        receivedBy: req.user.id,
        paidAt,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    await conn.commit();
    conn.release();

    // 7. Asynchronous Automated Email Notification (Decoupled & Non-blocking)
    triggerConsultationPaymentEmail(pool, bill.id).catch((emailErr) => {
      console.error(`[Email Notification Error - Bill #${bill.bill_number}]:`, emailErr.message);
    });

    return res.status(200).json({
      success: true,
      message: `Cash payment confirmed for bill ${bill.bill_number}. Official receipt is now available to patient.`,
      data: {
        billId: bill.id,
        billNumber: bill.bill_number,
        appointmentId: bill.appointment_id,
        totalAmount: bill.total_amount,
        paymentMethod: pMethod,
        paymentStatus: 'COMPLETED',
        paidAt,
        receivedBy: req.user.id,
      },
    });
  } catch (error) {
    await conn.rollback();
    conn.release();
    console.error('[Confirm Cash Payment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to confirm cash payment' });
  }
}

/**
 * GET /api/consultation-bills/metrics
 * Summary billing metrics for Hospital Admin and Staff dashboards.
 */
export async function getBillingMetrics(req, res) {
  try {
    const pool = getDbPool();
    const context = await resolveUserContext(pool, req.user);

    if (!context.hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const hospitalId = context.hospitalId;

    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS totalBills,
         SUM(CASE WHEN payment_status = 'COMPLETED' THEN 1 ELSE 0 END) AS completedBills,
         SUM(CASE WHEN payment_status = 'PENDING' THEN 1 ELSE 0 END) AS pendingBills,
         COALESCE(SUM(CASE WHEN payment_status = 'COMPLETED' THEN total_amount ELSE 0 END), 0) AS totalCollectedAmount,
         COALESCE(SUM(CASE WHEN payment_status = 'PENDING' THEN total_amount ELSE 0 END), 0) AS pendingAmount,
         SUM(CASE WHEN payment_method = 'CASH' THEN 1 ELSE 0 END) AS cashCount,
         SUM(CASE WHEN payment_method = 'UPI_GPAY' THEN 1 ELSE 0 END) AS upiCount
       FROM consultation_bills
       WHERE hospital_id = ?`,
      [hospitalId]
    );

    const m = rows[0] || {};

    return res.status(200).json({
      success: true,
      data: {
        totalBills: parseInt(m.totalBills || 0, 10),
        completedBills: parseInt(m.completedBills || 0, 10),
        pendingBills: parseInt(m.pendingBills || 0, 10),
        totalCollectedAmount: parseFloat(m.totalCollectedAmount || 0),
        pendingAmount: parseFloat(m.pendingAmount || 0),
        cashCount: parseInt(m.cashCount || 0, 10),
        upiCount: parseInt(m.upiCount || 0, 10),
      },
    });
  } catch (error) {
    console.error('[Get Billing Metrics Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve billing metrics' });
  }
}
