import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';
import {
  triggerAppointmentBookedEmail,
  triggerAppointmentConfirmedEmail,
  triggerAppointmentCancelledEmail,
  triggerAppointmentRescheduledEmail,
  triggerConsultationPaymentEmail,
} from '../services/email/email.service.js';

const VALID_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'IN_WAITING',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'ADMITTED',
  'RESCHEDULED',
];

const VALID_APPOINTMENT_TYPES = ['FIRST_VISIT', 'FOLLOW_UP', 'EMERGENCY'];
const VALID_PAYMENT_METHODS = ['CASH', 'UPI_GPAY', 'RAZORPAY'];

const DAYS_OF_WEEK = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

/**
 * Helper to format date string YYYY-MM-DD
 */
function formatDateOnly(d) {
  if (!d) return '';
  if (typeof d === 'string') return d.split('T')[0];
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Helper to check if an appointment datetime is within 4 hours from now
 */
function isWithinFourHours(appointmentDate, appointmentTime) {
  const dateStr = formatDateOnly(appointmentDate);
  const timeStr = String(appointmentTime).length === 5 ? `${appointmentTime}:00` : String(appointmentTime).slice(0, 8);
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss] = timeStr.split(':').map(Number);
  const appDateTime = new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0);
  const now = new Date();
  const diffHours = (appDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
  return diffHours < 4;
}

/**
 * Helper to check if an appointment datetime is in the past
 */
function isPastDateTime(appointmentDate, appointmentTime) {
  const dateStr = formatDateOnly(appointmentDate);
  const timeStr = String(appointmentTime).length === 5 ? `${appointmentTime}:00` : String(appointmentTime).slice(0, 8);
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss] = timeStr.split(':').map(Number);
  const appDateTime = new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0);
  const now = new Date();
  return appDateTime < now;
}

/**
 * Helper to check if an appointment date exceeds the 3-month (90-day) advance window
 */
function isBeyondThreeMonths(appointmentDate) {
  const dateStr = formatDateOnly(appointmentDate);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  return target > maxDate;
}

/**
 * Helper to generate a unique consultation bill number per hospital
 * Format: [HOSPITAL_CODE]-CB-YYYY-XXXXX
 */
async function generateBillNumber(conn, hospitalId) {
  const [hospRows] = await conn.query('SELECT code FROM hospitals WHERE id = ?', [hospitalId]);
  const hospCode = hospRows.length > 0 && hospRows[0].code ? hospRows[0].code : 'HOSP';
  const year = new Date().getFullYear();
  const prefix = `${hospCode}-CB-${year}-`;

  const [countRows] = await conn.query(
    'SELECT COUNT(*) AS total FROM consultation_bills WHERE hospital_id = ? AND bill_number LIKE ?',
    [hospitalId, `${prefix}%`]
  );

  let seq = (countRows[0]?.total || 0) + 1;
  let candidate = `${prefix}${String(seq).padStart(5, '0')}`;

  let [existing] = await conn.query(
    'SELECT id FROM consultation_bills WHERE hospital_id = ? AND bill_number = ?',
    [hospitalId, candidate]
  );

  while (existing.length > 0) {
    seq++;
    candidate = `${prefix}${String(seq).padStart(5, '0')}`;
    [existing] = await conn.query(
      'SELECT id FROM consultation_bills WHERE hospital_id = ? AND bill_number = ?',
      [hospitalId, candidate]
    );
  }

  return candidate;
}

/**
 * Helper to create an in-app notification record
 */
async function createNotification(conn, { hospitalId, recipientUserId, type, title, message }) {
  if (!recipientUserId) return;
  try {
    await conn.query(
      `INSERT INTO notification_records (hospital_id, recipient_user_id, notification_type, title, message, is_read)
       VALUES (?, ?, ?, ?, ?, FALSE)`,
      [hospitalId, recipientUserId, type, title, message]
    );
  } catch (err) {
    console.error('[Notification Record Error]:', err);
  }
}

/**
 * GET /api/appointments/meta
 * Retrieve appointment metadata, active hospital departments, available doctors,
 * appointment types, statuses, and payment methods.
 */
export async function getAppointmentMeta(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    let depts = [];
    let docs = [];

    if (hospitalId) {
      // 1. Hospital Departments
      const [deptRows] = await pool.query(
        `SELECT hd.id, hd.hospital_id, hd.global_department_id,
                COALESCE(hd.custom_name, gd.name) AS name, gd.code
         FROM hospital_departments hd
         JOIN global_departments gd ON hd.global_department_id = gd.id
         WHERE hd.hospital_id = ? AND hd.is_active = TRUE
         ORDER BY COALESCE(hd.custom_name, gd.name) ASC`,
        [hospitalId]
      );
      depts = deptRows;

      // 2. Active Doctors in this hospital
      const [docRows] = await pool.query(
        `SELECT dp.id, dp.hospital_id, dp.hospital_department_id, dp.specialization,
                dp.qualification, dp.consultation_fee, dp.status AS availability_status,
                u.id AS user_id, u.first_name, u.last_name,
                CONCAT('Dr. ', u.first_name, ' ', u.last_name) AS full_name,
                COALESCE(hd.custom_name, gd.name) AS department_name
         FROM doctor_profiles dp
         JOIN users u ON dp.user_id = u.id
         JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
         JOIN global_departments gd ON hd.global_department_id = gd.id
         WHERE dp.hospital_id = ? AND u.status = 'ACTIVE' AND dp.status = 'AVAILABLE'
         ORDER BY u.first_name ASC`,
        [hospitalId]
      );
      docs = docRows;
    } else if (req.user.role === 'PATIENT') {
      // For patient portal: if patient profile exists, find their registered hospital
      const [patRows] = await pool.query(
        'SELECT hospital_id FROM patients WHERE user_id = ?',
        [req.user.id]
      );
      const targetHospitalId = patRows.length > 0 ? patRows[0].hospital_id : null;

      if (targetHospitalId) {
        const [deptRows] = await pool.query(
          `SELECT hd.id, hd.hospital_id, hd.global_department_id,
                  COALESCE(hd.custom_name, gd.name) AS name, gd.code
           FROM hospital_departments hd
           JOIN global_departments gd ON hd.global_department_id = gd.id
           WHERE hd.hospital_id = ? AND hd.is_active = TRUE
           ORDER BY COALESCE(hd.custom_name, gd.name) ASC`,
          [targetHospitalId]
        );
        depts = deptRows;

        const [docRows] = await pool.query(
          `SELECT dp.id, dp.hospital_id, dp.hospital_department_id, dp.specialization,
                  dp.qualification, dp.consultation_fee, dp.status AS availability_status,
                  u.id AS user_id, u.first_name, u.last_name,
                  CONCAT('Dr. ', u.first_name, ' ', u.last_name) AS full_name,
                  COALESCE(hd.custom_name, gd.name) AS department_name
           FROM doctor_profiles dp
           JOIN users u ON dp.user_id = u.id
           JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
           JOIN global_departments gd ON hd.global_department_id = gd.id
           WHERE dp.hospital_id = ? AND u.status = 'ACTIVE' AND dp.status = 'AVAILABLE'
           ORDER BY u.first_name ASC`,
          [targetHospitalId]
        );
        docs = docRows;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        departments: depts,
        doctors: docs,
        appointmentTypes: VALID_APPOINTMENT_TYPES,
        statuses: VALID_STATUSES,
        paymentMethods: VALID_PAYMENT_METHODS,
      },
      message: 'Appointment metadata retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Appointment Meta Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve appointment metadata' });
  }
}

/**
 * GET /api/appointments/slots
 * Retrieve doctor availability and generated appointment time slots for a given date.
 * Query params: doctorId (required), date (required YYYY-MM-DD)
 */
export async function getDoctorSlots(req, res) {
  try {
    const { doctorId, date } = req.query;

    if (!doctorId) {
      return res.status(400).json({ success: false, message: 'Doctor ID is required' });
    }
    if (!date) {
      return res.status(400).json({ success: false, message: 'Appointment date is required (YYYY-MM-DD)' });
    }

    const pool = getDbPool();

    // 1. Fetch doctor profile & verification
    const [docRows] = await pool.query(
      `SELECT dp.id, dp.hospital_id, dp.consultation_fee, dp.status AS doc_status,
              u.status AS user_status, CONCAT('Dr. ', u.first_name, ' ', u.last_name) AS full_name,
              hd.is_active AS dept_is_active
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       WHERE dp.id = ?`,
      [doctorId]
    );

    if (docRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' });
    }

    const doctor = docRows[0];

    // Hospital tenant boundary check
    if (req.user.hospitalId && req.user.hospitalId !== doctor.hospital_id) {
      return res.status(404).json({ success: false, message: 'Doctor not found in this hospital' });
    }

    // Check doctor and department status
    if (doctor.user_status !== 'ACTIVE' || doctor.doc_status === 'INACTIVE') {
      return res.status(400).json({ success: false, message: 'This doctor is currently inactive' });
    }
    if (doctor.doc_status === 'ON_LEAVE') {
      return res.status(400).json({ success: false, message: 'Doctor is on leave on this date' });
    }
    if (!doctor.dept_is_active) {
      return res.status(400).json({ success: false, message: 'Doctor department is currently inactive' });
    }

    // 2. Determine Day of Week
    const parsedDate = new Date(`${date}T00:00:00`);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date format' });
    }

    const dayOfWeek = DAYS_OF_WEEK[parsedDate.getDay()];

    // 3. Fetch doctor schedule for this day
    const [scheduleRows] = await pool.query(
      `SELECT start_time, end_time, slot_duration_minutes, max_patients, is_active
       FROM doctor_schedules
       WHERE doctor_id = ? AND day_of_week = ? AND is_active = TRUE`,
      [doctorId, dayOfWeek]
    );

    let schedules = scheduleRows;
    if (schedules.length === 0) {
      // Default clinic schedule if no custom schedule is configured
      // Monday to Saturday: 09:00:00 to 17:00:00, 15 min slots, max 30 patients
      if (dayOfWeek !== 'SUNDAY') {
        schedules = [
          {
            start_time: '09:00:00',
            end_time: '17:00:00',
            slot_duration_minutes: 15,
            max_patients: 30,
            is_active: true,
          },
        ];
      } else {
        // Sunday default closed unless explicit schedule configured
        return res.status(200).json({
          success: true,
          data: {
            doctor: {
              id: doctor.id,
              name: doctor.full_name,
              consultationFee: doctor.consultation_fee,
            },
            date,
            dayOfWeek,
            isWorkingDay: false,
            message: 'Doctor does not have scheduled consultation hours on Sundays',
            slots: [],
            totalSlots: 0,
            availableSlots: 0,
          },
        });
      }
    }

    // 4. Fetch existing booked appointments for this doctor on this date
    const [bookedRows] = await pool.query(
      `SELECT appointment_time, token_number, status
       FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND status NOT IN ('CANCELLED', 'REJECTED')`,
      [doctorId, date]
    );

    const bookedTimes = new Set(
      bookedRows.map((b) => {
        const timePart = String(b.appointment_time).slice(0, 5); // HH:mm
        return timePart;
      })
    );

    // 5. Generate slots across schedule windows
    const slots = [];
    const now = new Date();
    const isToday = formatDateOnly(now) === date;

    for (const sched of schedules) {
      const [startH, startM] = String(sched.start_time).split(':').map(Number);
      const [endH, endM] = String(sched.end_time).split(':').map(Number);
      const step = sched.slot_duration_minutes || 15;

      let currentMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;

      while (currentMinutes + step <= endMinutes) {
        const h = Math.floor(currentMinutes / 60);
        const m = currentMinutes % 60;
        const time24 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        const timeStrDb = `${time24}:00`;

        // Format 12-hour label
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        const label = `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;

        // Check if slot is already booked
        const isBooked = bookedTimes.has(time24);

        // Check if slot has passed today
        let isPast = false;
        if (isToday) {
          const slotDateTime = new Date(`${date}T${timeStrDb}`);
          isPast = slotDateTime <= now;
        }

        const isAvailable = !isBooked && !isPast;

        slots.push({
          time: timeStrDb,
          timeFormatted: time24,
          label,
          isAvailable,
          isBooked,
          isPast,
        });

        currentMinutes += step;
      }
    }

    const availableCount = slots.filter((s) => s.isAvailable).length;

    return res.status(200).json({
      success: true,
      data: {
        doctor: {
          id: doctor.id,
          name: doctor.full_name,
          consultationFee: doctor.consultation_fee,
        },
        date,
        dayOfWeek,
        isWorkingDay: true,
        slots,
        totalSlots: slots.length,
        availableSlots: availableCount,
        bookedCount: bookedRows.length,
      },
      message: 'Doctor appointment slots retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Doctor Slots Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve doctor slots' });
  }
}

/**
 * GET /api/appointments
 * List appointments with pagination, search, and filters.
 * Scoped by role:
 * - PATIENT: own appointments
 * - DOCTOR: own assigned appointments
 * - HOSPITAL_ADMIN / STAFF: hospital appointments
 */
export async function getAppointments(req, res) {
  try {
    const {
      search = '',
      status = 'ALL',
      date = '',
      doctorId = '',
      departmentId = '',
      appointmentType = 'ALL',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();
    const whereConditions = [];
    const queryParams = [];

    // Role-based scope enforcement
    if (req.user.role === 'PATIENT') {
      // Find patient profile ID
      const [patRows] = await pool.query('SELECT id, hospital_id FROM patients WHERE user_id = ?', [req.user.id]);
      if (patRows.length === 0) {
        return res.status(200).json({
          success: true,
          data: { appointments: [], pagination: { total: 0, page: 1, limit: limitNum, totalPages: 1 } },
          message: 'No patient record found',
        });
      }
      whereConditions.push('a.patient_id = ?');
      queryParams.push(patRows[0].id);
    } else if (req.user.role === 'DOCTOR') {
      // Find doctor profile ID
      const [docRows] = await pool.query('SELECT id, hospital_id FROM doctor_profiles WHERE user_id = ?', [req.user.id]);
      if (docRows.length === 0) {
        return res.status(200).json({
          success: true,
          data: { appointments: [], pagination: { total: 0, page: 1, limit: limitNum, totalPages: 1 } },
          message: 'No doctor profile found',
        });
      }
      whereConditions.push('a.doctor_id = ?');
      queryParams.push(docRows[0].id);
      // Also enforce hospital ID
      whereConditions.push('a.hospital_id = ?');
      queryParams.push(docRows[0].hospital_id);
    } else if (req.user.hospitalId) {
      // HOSPITAL_ADMIN and STAFF
      whereConditions.push('a.hospital_id = ?');
      queryParams.push(req.user.hospitalId);
    } else {
      return res.status(403).json({ success: false, message: 'Unauthorized role access' });
    }

    // Filter by Status
    if (status && status !== 'ALL') {
      whereConditions.push('a.status = ?');
      queryParams.push(status.toUpperCase());
    }

    // Filter by Date
    if (date && date.trim()) {
      whereConditions.push('a.appointment_date = ?');
      queryParams.push(date.trim());
    }

    // Filter by Doctor
    if (doctorId && parseInt(doctorId, 10)) {
      whereConditions.push('a.doctor_id = ?');
      queryParams.push(parseInt(doctorId, 10));
    }

    // Filter by Department
    if (departmentId && parseInt(departmentId, 10)) {
      whereConditions.push('a.hospital_department_id = ?');
      queryParams.push(parseInt(departmentId, 10));
    }

    // Filter by Appointment Type
    if (appointmentType && appointmentType !== 'ALL') {
      whereConditions.push('a.appointment_type = ?');
      queryParams.push(appointmentType.toUpperCase());
    }

    // Search by patient name, UHID, doctor name, token
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push(
        `(p.first_name LIKE ? OR p.last_name LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR p.uhid LIKE ? OR u_doc.first_name LIKE ? OR u_doc.last_name LIKE ? OR CONCAT(u_doc.first_name, ' ', u_doc.last_name) LIKE ? OR CAST(a.token_number AS CHAR) = ?)`
      );
      queryParams.push(term, term, term, term, term, term, term, search.trim());
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Count total matching
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctor_profiles dp ON a.doctor_id = dp.id
      JOIN users u_doc ON dp.user_id = u_doc.id
      JOIN hospital_departments hd ON a.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      ${whereClause}
    `;

    const [countRows] = await pool.query(countQuery, queryParams);
    const total = countRows[0]?.total || 0;

    // Fetch paginated appointments
    const listQuery = `
      SELECT 
        a.id,
        a.hospital_id,
        a.patient_id,
        a.doctor_id,
        a.hospital_department_id,
        a.appointment_date,
        a.appointment_time,
        a.token_number,
        a.status,
        a.appointment_type,
        a.parent_appointment_id,
        a.reason_for_visit,
        a.cancellation_reason,
        a.cancelled_at,
        a.booked_via,
        a.created_at,
        a.updated_at,
        p.uhid,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.phone AS patient_phone,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        u_doc.first_name AS doctor_first_name,
        u_doc.last_name AS doctor_last_name,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        dp.consultation_fee,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        cb.id AS consultation_bill_id,
        cb.bill_number,
        cb.payment_status,
        cb.payment_method,
        cb.total_amount AS billed_amount
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctor_profiles dp ON a.doctor_id = dp.id
      JOIN users u_doc ON dp.user_id = u_doc.id
      JOIN hospital_departments hd ON a.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN consultation_bills cb ON a.id = cb.appointment_id
      ${whereClause}
      ORDER BY a.appointment_date DESC, a.appointment_time ASC, a.token_number ASC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    return res.status(200).json({
      success: true,
      data: {
        appointments: rows,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Appointments retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Appointments Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve appointments' });
  }
}

/**
 * GET /api/appointments/:id
 * Retrieve full details of an appointment including consultation bill and reschedule history.
 */
export async function getAppointmentById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        a.*,
        p.uhid,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.phone AS patient_phone,
        p.email AS patient_email,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.blood_group AS patient_blood_group,
        p.user_id AS patient_user_id,
        u_doc.first_name AS doctor_first_name,
        u_doc.last_name AS doctor_last_name,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        dp.qualification AS doctor_qualification,
        dp.consultation_fee,
        dp.user_id AS doctor_user_id,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        cb.id AS bill_id,
        cb.bill_number,
        cb.consultation_fee AS bill_consultation_fee,
        cb.discount_amount,
        cb.tax_amount,
        cb.total_amount,
        cb.payment_method,
        cb.payment_status,
        cb.transaction_reference,
        cb.paid_at,
        CONCAT(u_cancel.first_name, ' ', u_cancel.last_name) AS cancelled_by_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctor_profiles dp ON a.doctor_id = dp.id
      JOIN users u_doc ON dp.user_id = u_doc.id
      JOIN hospital_departments hd ON a.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN consultation_bills cb ON a.id = cb.appointment_id
      LEFT JOIN users u_cancel ON a.cancelled_by = u_cancel.id
      WHERE a.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const appointment = rows[0];

    // Access control:
    // PATIENT: can only view their own appointment
    if (req.user.role === 'PATIENT') {
      if (appointment.patient_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own appointments' });
      }
    } else if (req.user.role === 'DOCTOR') {
      // DOCTOR: can only view appointments assigned to them
      if (appointment.doctor_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view appointments assigned to you' });
      }
      if (appointment.hospital_id !== req.user.hospitalId) {
        return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
      }
    } else {
      // HOSPITAL_ADMIN & STAFF: must match hospital tenant
      if (appointment.hospital_id !== req.user.hospitalId) {
        return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
      }
    }

    // Fetch reschedule history
    const [rescheduleHistory] = await pool.query(
      `SELECT arh.*, CONCAT(u.first_name, ' ', u.last_name) AS rescheduled_by_name
       FROM appointment_reschedule_history arh
       LEFT JOIN users u ON arh.rescheduled_by = u.id
       WHERE arh.appointment_id = ?
       ORDER BY arh.rescheduled_at DESC`,
      [id]
    );

    // Fetch consultation details if exists
    let consultation = null;
    const [cRows] = await pool.query(
      'SELECT * FROM consultations WHERE appointment_id = ?',
      [id]
    );
    if (cRows.length > 0) {
      const c = cRows[0];
      const [rxRows] = await pool.query(
        'SELECT * FROM prescriptions WHERE consultation_id = ? OR appointment_id = ?',
        [c.id, id]
      );
      const prescriptions = [];
      for (const rx of rxRows) {
        const [items] = await pool.query(
          `SELECT pi.*, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.sku
           FROM prescription_items pi
           JOIN medicines m ON pi.medicine_id = m.id
           WHERE pi.prescription_id = ?`,
          [rx.id]
        );
        prescriptions.push({ ...rx, items });
      }

      const [fuRows] = await pool.query(
        `SELECT fu.*, 
                a_fu.appointment_date AS scheduled_date,
                a_fu.appointment_time AS scheduled_time,
                a_fu.token_number AS scheduled_token,
                a_fu.status AS appointment_status
         FROM follow_ups fu
         LEFT JOIN appointments a_fu ON fu.follow_up_appointment_id = a_fu.id
         WHERE fu.consultation_id = ? OR fu.original_appointment_id = ?`,
        [c.id, id]
      );

      consultation = {
        ...c,
        prescriptions,
        followUp: fuRows[0] || null,
      };
    }

    // Fetch investigations for this appointment
    const [invRows] = await pool.query(
      `SELECT plt.*, glt.test_code, glt.test_name, glt.category, glt.sample_type, glt.normal_range, glt.units,
              lr.id AS report_id, lr.result_date, lr.conclusion, lr.report_file_url, lr.file_name AS report_file_name, lr.is_verified
       FROM patient_lab_tests plt
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       WHERE plt.appointment_id = ?
       ORDER BY plt.id ASC`,
      [id]
    );

    if (consultation) {
      consultation.investigations = invRows;
    }

    return res.status(200).json({
      success: true,
      data: {
        ...appointment,
        rescheduleHistory,
        consultation,
        investigations: invRows,
      },
      message: 'Appointment details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Appointment By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve appointment details' });
  }
}

/**
 * POST /api/appointments
 * Book a new appointment.
 * Supported callers:
 * - PATIENT: books for themselves (booked_via: ONLINE_PORTAL, status: PENDING)
 * - HOSPITAL_ADMIN / STAFF: books on behalf of walk-in patient (booked_via: WALK_IN_RECEPTION, status: CONFIRMED or PENDING)
 */
export async function bookAppointment(req, res) {
  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const {
      patientId,
      patient_id,
      doctorId,
      doctor_id,
      departmentId,
      department_id,
      hospital_department_id,
      appointmentDate,
      appointment_date,
      appointmentTime,
      appointment_time,
      appointmentType = 'FIRST_VISIT',
      appointment_type,
      reasonForVisit,
      reason_for_visit,
      parentAppointmentId,
      parent_appointment_id,
      paymentMethod = 'CASH',
      payment_method,
      isPaid = false,
    } = req.body;

    const targetDocId = parseInt(doctorId || doctor_id, 10);
    const dateVal = String(appointmentDate || appointment_date || '').trim();
    let timeVal = String(appointmentTime || appointment_time || '').trim();
    if (timeVal.length === 5) timeVal = `${timeVal}:00`;

    const appType = (appointmentType || appointment_type || 'FIRST_VISIT').toUpperCase();
    const reason = (reasonForVisit || reason_for_visit || '').trim();
    const parentId = parentAppointmentId || parent_appointment_id ? parseInt(parentAppointmentId || parent_appointment_id, 10) : null;
    const payMethod = (paymentMethod || payment_method || 'CASH').toUpperCase();

    // 1. Validation
    if (!targetDocId) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Doctor ID is required' });
    }
    if (!dateVal) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Appointment date is required (YYYY-MM-DD)' });
    }
    if (!timeVal) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Appointment time is required (HH:mm:ss)' });
    }
    if (!VALID_APPOINTMENT_TYPES.includes(appType)) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Invalid appointment type. Allowed: ${VALID_APPOINTMENT_TYPES.join(', ')}` });
    }

    // 2. Resolve Patient ID and Hospital Tenant
    let finalPatientId = null;
    let targetHospitalId = req.user.hospitalId;

    if (req.user.role === 'PATIENT') {
      // Find patient profile linked to this user
      const [patRows] = await conn.query(
        'SELECT id, hospital_id FROM patients WHERE user_id = ?',
        [req.user.id]
      );
      if (patRows.length === 0) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: 'No registered patient profile found for this account' });
      }
      finalPatientId = patRows[0].id;
      targetHospitalId = patRows[0].hospital_id;
    } else {
      // Staff or Admin booking on behalf of patient
      finalPatientId = parseInt(patientId || patient_id, 10);
      if (!finalPatientId) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: 'Patient ID is required for staff booking' });
      }

      // Verify patient belongs to this hospital
      const [patRows] = await conn.query(
        'SELECT id FROM patients WHERE id = ? AND hospital_id = ?',
        [finalPatientId, targetHospitalId]
      );
      if (patRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Patient not found in this hospital' });
      }
    }

    // 3. Time Restrictions:
    // Past appointments forbidden
    if (isPastDateTime(dateVal, timeVal)) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Cannot book an appointment in the past' });
    }

    // Maximum advance booking of 3 months (90 days)
    if (isBeyondThreeMonths(dateVal)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Appointments cannot be booked more than 3 months (90 days) in advance',
      });
    }

    // 4. Validate Doctor and Department
    const [docRows] = await conn.query(
      `SELECT dp.id, dp.hospital_id, dp.hospital_department_id, dp.consultation_fee,
              dp.status AS doc_status, u.status AS user_status, u.id AS doc_user_id,
              hd.is_active AS dept_is_active
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       WHERE dp.id = ? AND dp.hospital_id = ?
       FOR UPDATE`,
      [targetDocId, targetHospitalId]
    );

    if (docRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Doctor not found in this hospital' });
    }

    const doctor = docRows[0];

    if (doctor.user_status !== 'ACTIVE' || doctor.doc_status === 'INACTIVE') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Cannot book appointment with an inactive doctor' });
    }
    if (doctor.doc_status === 'ON_LEAVE') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Doctor is currently on leave' });
    }
    if (!doctor.dept_is_active) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Cannot book appointment in an inactive department' });
    }

    const finalDeptId = doctor.hospital_department_id;

    // 5. Prevent double-booking / overlapping appointments for the same doctor at that datetime
    const [existingBookings] = await conn.query(
      `SELECT id FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND appointment_time = ?
         AND status NOT IN ('CANCELLED', 'REJECTED')
       FOR UPDATE`,
      [targetDocId, dateVal, timeVal]
    );

    if (existingBookings.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: 'SLOT_ALREADY_BOOKED',
        message: 'This appointment slot is already booked for Dr. Please select another time slot.',
      });
    }

    // 6. Sequential Token Number Allocation for this doctor on this date
    const [tokenRows] = await conn.query(
      `SELECT COALESCE(MAX(token_number), 0) + 1 AS next_token
       FROM appointments
       WHERE doctor_id = ? AND appointment_date = ?
       FOR UPDATE`,
      [targetDocId, dateVal]
    );

    const tokenNumber = tokenRows[0].next_token;

    // 7. Booking metadata & initial status
    const bookedVia = req.user.role === 'PATIENT' ? 'ONLINE_PORTAL' : 'WALK_IN_RECEPTION';
    // Walk-in reception bookings default to CONFIRMED; Online portal bookings default to PENDING
    const initialStatus = bookedVia === 'ONLINE_PORTAL' ? 'PENDING' : 'CONFIRMED';

    // 8. Insert Appointment Record
    const [appResult] = await conn.query(
      `INSERT INTO appointments (
        hospital_id, patient_id, doctor_id, hospital_department_id,
        appointment_date, appointment_time, token_number, status,
        appointment_type, parent_appointment_id, reason_for_visit,
        booked_via, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        targetHospitalId,
        finalPatientId,
        targetDocId,
        finalDeptId,
        dateVal,
        timeVal,
        tokenNumber,
        initialStatus,
        appType,
        parentId,
        reason || null,
        bookedVia,
        req.user.id,
      ]
    );

    const appointmentId = appResult.insertId;

    // 9. Generate Outpatient Consultation Bill
    const billNumber = await generateBillNumber(conn, targetHospitalId);
    const consultationFee = parseFloat(doctor.consultation_fee) || 0.0;
    const initialPaymentStatus = (payMethod === 'UPI_GPAY' || isPaid || (bookedVia === 'WALK_IN_RECEPTION' && isPaid)) ? 'COMPLETED' : 'PENDING';
    const paidAt = initialPaymentStatus === 'COMPLETED' ? new Date() : null;
    const receivedBy = initialPaymentStatus === 'COMPLETED' ? req.user.id : null;

    const [billResult] = await conn.query(
      `INSERT INTO consultation_bills (
        hospital_id, appointment_id, patient_id, doctor_id,
        bill_number, bill_date, consultation_fee, discount_amount,
        tax_amount, total_amount, payment_method, payment_status,
        paid_at, billed_by, received_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.00, 0.00, ?, ?, ?, ?, ?, ?)`,
      [
        targetHospitalId,
        appointmentId,
        finalPatientId,
        targetDocId,
        billNumber,
        dateVal,
        consultationFee,
        consultationFee,
        VALID_PAYMENT_METHODS.includes(payMethod) ? payMethod : 'CASH',
        initialPaymentStatus,
        paidAt,
        req.user.id,
        receivedBy,
      ]
    );

    // 10. Notifications
    // Patient notification
    const [patUserRows] = await conn.query('SELECT user_id FROM patients WHERE id = ?', [finalPatientId]);
    if (patUserRows.length > 0 && patUserRows[0].user_id) {
      await createNotification(conn, {
        hospitalId: targetHospitalId,
        recipientUserId: patUserRows[0].user_id,
        type: 'APPOINTMENT_BOOKED',
        title: initialStatus === 'CONFIRMED' ? 'Appointment Confirmed' : 'Appointment Request Received',
        message: `Your appointment is scheduled on ${dateVal} at ${timeVal} (Token #${tokenNumber}). Status: ${initialStatus}.`,
      });
    }

    // Doctor notification
    if (doctor.doc_user_id) {
      await createNotification(conn, {
        hospitalId: targetHospitalId,
        recipientUserId: doctor.doc_user_id,
        type: 'NEW_APPOINTMENT',
        title: 'New Appointment Scheduled',
        message: `New appointment on ${dateVal} at ${timeVal} (Token #${tokenNumber}) for patient. Status: ${initialStatus}.`,
      });
    }

    await conn.commit();

    // Trigger Automated Email Notification (decoupled from commit)
    if (initialStatus === 'CONFIRMED') {
      triggerAppointmentConfirmedEmail(pool, appointmentId).catch((err) =>
        console.error('[Email Trigger Error - Confirmed]:', err.message)
      );
    } else {
      triggerAppointmentBookedEmail(pool, appointmentId).catch((err) =>
        console.error('[Email Trigger Error - Booked]:', err.message)
      );
    }

    // Trigger Consultation Payment Email if payment completed upon booking (e.g. UPI/GPay)
    if (initialPaymentStatus === 'COMPLETED') {
      triggerConsultationPaymentEmail(pool, billResult.insertId).catch((err) =>
        console.error('[Email Trigger Error - Consultation Bill]:', err.message)
      );
    }

    // 11. Audit Log
    await logActivity(pool, {
      hospitalId: targetHospitalId,
      userId: req.user.id,
      action: 'BOOK_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: appointmentId,
      details: {
        patientId: finalPatientId,
        doctorId: targetDocId,
        date: dateVal,
        time: timeVal,
        tokenNumber,
        status: initialStatus,
        bookedVia,
        billNumber,
        consultationFee,
        paymentStatus: initialPaymentStatus,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(201).json({
      success: true,
      data: {
        id: appointmentId,
        hospitalId: targetHospitalId,
        patientId: finalPatientId,
        doctorId: targetDocId,
        departmentId: finalDeptId,
        appointmentDate: dateVal,
        appointmentTime: timeVal,
        tokenNumber,
        status: initialStatus,
        appointmentType: appType,
        bookedVia,
        consultationBill: {
          id: billResult.insertId,
          billNumber,
          consultationFee,
          paymentStatus: initialPaymentStatus,
          paymentMethod: payMethod,
        },
      },
      message:
        initialStatus === 'CONFIRMED'
          ? 'Appointment booked and confirmed successfully'
          : 'Appointment booked successfully. Awaiting doctor confirmation.',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Book Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to book appointment' });
  } finally {
    conn.release();
  }
}

/**
 * POST /api/appointments/:id/reschedule
 * Reschedule an appointment to a new date and time.
 * Rules:
 * - Can only reschedule if status is PENDING or CONFIRMED.
 * - Four-Hour Rule: Patient cannot reschedule if scheduled appointment is within 4 hours.
 * - Max 3-month advance restriction.
 * - No past date/time.
 * - Checks slot collision for new datetime.
 * - Allocates new sequential token for that date.
 * - Inserts audit entry in appointment_reschedule_history.
 */
export async function rescheduleAppointment(req, res) {
  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const { id } = req.params;
    const { newDate, new_date, newTime, new_time, appointmentDate, appointment_date, appointmentTime, appointment_time, reason } = req.body;

    const targetNewDate = String(newDate || new_date || appointmentDate || appointment_date || '').trim();
    let targetNewTime = String(newTime || new_time || appointmentTime || appointment_time || '').trim();
    if (targetNewTime.length === 5) targetNewTime = `${targetNewTime}:00`;

    if (!targetNewDate) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'New appointment date is required' });
    }
    if (!targetNewTime) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'New appointment time is required' });
    }

    // 1. Fetch current appointment
    const [rows] = await conn.query(
      `SELECT a.*, p.user_id AS patient_user_id, dp.user_id AS doc_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = rows[0];

    // Access control
    if (req.user.role === 'PATIENT') {
      if (app.patient_user_id !== req.user.id) {
        await conn.rollback();
        return res.status(403).json({ success: false, message: 'Access denied: You may only reschedule your own appointments' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Status check: only PENDING or CONFIRMED can be rescheduled
    if (!['PENDING', 'CONFIRMED'].includes(app.status)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot reschedule an appointment with status '${app.status}'. Only PENDING or CONFIRMED appointments can be rescheduled.`,
      });
    }

    // 2. Four-Hour Rule (enforced for patients)
    if (req.user.role === 'PATIENT') {
      if (isWithinFourHours(app.appointment_date, app.appointment_time)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'FOUR_HOUR_RULE_VIOLATION',
          message: 'Appointments cannot be rescheduled within 4 hours of the scheduled time. Please contact reception.',
        });
      }
    }

    // 3. Past and 3-month validation for new date/time
    if (isPastDateTime(targetNewDate, targetNewTime)) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Cannot reschedule to a date or time in the past' });
    }

    if (isBeyondThreeMonths(targetNewDate)) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Cannot reschedule more than 3 months in advance' });
    }

    // 4. Check slot availability for new date/time (excluding current appointment id)
    const [existing] = await conn.query(
      `SELECT id FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND appointment_time = ?
         AND id != ? AND status NOT IN ('CANCELLED', 'REJECTED')
       FOR UPDATE`,
      [app.doctor_id, targetNewDate, targetNewTime, id]
    );

    if (existing.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: 'SLOT_ALREADY_BOOKED',
        message: 'The selected new time slot is already booked for this doctor. Please choose another time.',
      });
    }

    // 5. New token allocation for the new date
    const [tokenRows] = await conn.query(
      `SELECT COALESCE(MAX(token_number), 0) + 1 AS next_token
       FROM appointments
       WHERE doctor_id = ? AND appointment_date = ?
       FOR UPDATE`,
      [app.doctor_id, targetNewDate]
    );
    const newTokenNumber = tokenRows[0].next_token;

    // 6. Record in appointment_reschedule_history
    const prevDateFormatted = formatDateOnly(app.appointment_date);
    await conn.query(
      `INSERT INTO appointment_reschedule_history (
        appointment_id, hospital_id, previous_date, previous_time,
        new_date, new_time, rescheduled_by, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        app.hospital_id,
        prevDateFormatted,
        app.appointment_time,
        targetNewDate,
        targetNewTime,
        req.user.id,
        reason || null,
      ]
    );

    // 7. Update appointment
    await conn.query(
      `UPDATE appointments
       SET appointment_date = ?, appointment_time = ?, token_number = ?,
           status = 'CONFIRMED', updated_at = NOW()
       WHERE id = ?`,
      [targetNewDate, targetNewTime, newTokenNumber, id]
    );

    // 8. Update bill_date in consultation_bills if exists
    await conn.query(
      'UPDATE consultation_bills SET bill_date = ?, updated_at = NOW() WHERE appointment_id = ?',
      [targetNewDate, id]
    );

    // 8b. Update follow_ups if this is a follow-up appointment
    await conn.query(
      'UPDATE follow_ups SET follow_up_date = ?, follow_up_time = ?, updated_at = NOW() WHERE follow_up_appointment_id = ?',
      [targetNewDate, targetNewTime, id]
    );

    // 9. Notifications
    if (app.patient_user_id) {
      await createNotification(conn, {
        hospitalId: app.hospital_id,
        recipientUserId: app.patient_user_id,
        type: 'APPOINTMENT_RESCHEDULED',
        title: 'Appointment Rescheduled',
        message: `Your appointment has been rescheduled to ${targetNewDate} at ${targetNewTime} (New Token #${newTokenNumber}).`,
      });
    }

    await conn.commit();

    // Trigger Automated Email Notification
    triggerAppointmentRescheduledEmail(pool, id, prevDateFormatted, app.appointment_time).catch((err) =>
      console.error('[Email Trigger Error - Rescheduled]:', err.message)
    );

    // 10. Audit Log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'RESCHEDULE_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: id,
      details: {
        previousDate: prevDateFormatted,
        previousTime: app.appointment_time,
        newDate: targetNewDate,
        newTime: targetNewTime,
        newTokenNumber,
        reason,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        previousDate: prevDateFormatted,
        previousTime: app.appointment_time,
        newDate: targetNewDate,
        newTime: targetNewTime,
        tokenNumber: newTokenNumber,
        status: 'CONFIRMED',
      },
      message: 'Appointment rescheduled successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Reschedule Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to reschedule appointment' });
  } finally {
    conn.release();
  }
}

/**
 * POST /api/appointments/:id/cancel
 * Cancel an appointment.
 * Rules:
 * - Only PENDING, CONFIRMED, or IN_WAITING appointments can be cancelled.
 * - Four-Hour Rule: Patient cannot cancel if scheduled appointment is within 4 hours.
 * - Records cancellation reason, cancelled_by, and cancelled_at.
 */
export async function cancelAppointment(req, res) {
  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const { id } = req.params;
    const { reason, cancellationReason } = req.body;
    const cancelReason = (cancellationReason || reason || '').trim();

    const [rows] = await conn.query(
      `SELECT a.*, p.user_id AS patient_user_id, dp.user_id AS doc_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = rows[0];

    // Access control
    if (req.user.role === 'PATIENT') {
      if (app.patient_user_id !== req.user.id) {
        await conn.rollback();
        return res.status(403).json({ success: false, message: 'Access denied: You may only cancel your own appointments' });
      }
    } else if (req.user.role === 'DOCTOR') {
      if (app.doc_user_id !== req.user.id) {
        await conn.rollback();
        return res.status(403).json({ success: false, message: 'Access denied: You may only cancel appointments assigned to you' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Cannot cancel already completed, admitted, or cancelled appointments
    if (['COMPLETED', 'ADMITTED', 'CANCELLED', 'REJECTED'].includes(app.status)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${app.status}'`,
      });
    }

    // Four-hour rule for patients
    if (req.user.role === 'PATIENT') {
      if (isWithinFourHours(app.appointment_date, app.appointment_time)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'FOUR_HOUR_RULE_VIOLATION',
          message: 'Appointments cannot be cancelled within 4 hours of the scheduled time. Please contact reception.',
        });
      }
    }

    // Update appointment
    await conn.query(
      `UPDATE appointments
       SET status = 'CANCELLED', cancellation_reason = ?, cancelled_by = ?,
           cancelled_at = NOW(), updated_at = NOW()
       WHERE id = ?`,
      [cancelReason || 'Cancelled by user', req.user.id, id]
    );

    // Sync follow_ups table if cancelling a follow-up appointment
    await conn.query(
      "UPDATE follow_ups SET status = 'CANCELLED', updated_at = NOW() WHERE follow_up_appointment_id = ?",
      [id]
    );

    // Notify patient / doctor
    if (app.patient_user_id && req.user.id !== app.patient_user_id) {
      await createNotification(conn, {
        hospitalId: app.hospital_id,
        recipientUserId: app.patient_user_id,
        type: 'APPOINTMENT_CANCELLED',
        title: 'Appointment Cancelled',
        message: `Your appointment scheduled for ${formatDateOnly(app.appointment_date)} at ${app.appointment_time} has been cancelled. Reason: ${cancelReason || 'N/A'}.`,
      });
    }

    await conn.commit();

    // Trigger Automated Email Notification
    triggerAppointmentCancelledEmail(pool, id, cancelReason, false).catch((err) =>
      console.error('[Email Trigger Error - Cancelled]:', err.message)
    );

    // Audit Log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'CANCEL_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: id,
      details: {
        reason: cancelReason,
        previousStatus: app.status,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        status: 'CANCELLED',
        cancellationReason: cancelReason,
        cancelledAt: new Date(),
      },
      message: 'Appointment cancelled successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Cancel Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to cancel appointment' });
  } finally {
    conn.release();
  }
}

/**
 * POST /api/appointments/:id/confirm
 * Doctor or Hospital Admin/Staff confirms a PENDING appointment.
 */
export async function confirmAppointment(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT a.*, p.user_id AS patient_user_id, dp.user_id AS doc_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = rows[0];

    // Authorization: Doctor must own it, or Staff/Admin belongs to same hospital
    if (req.user.role === 'DOCTOR') {
      if (app.doc_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only confirm appointments assigned to you' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    if (app.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `Only PENDING appointments can be confirmed. Current status is '${app.status}'.`,
      });
    }

    await pool.query(
      "UPDATE appointments SET status = 'CONFIRMED', updated_at = NOW() WHERE id = ?",
      [id]
    );

    // Notify patient
    if (app.patient_user_id) {
      await createNotification(pool, {
        hospitalId: app.hospital_id,
        recipientUserId: app.patient_user_id,
        type: 'APPOINTMENT_CONFIRMED',
        title: 'Appointment Confirmed',
        message: `Your appointment for ${formatDateOnly(app.appointment_date)} at ${app.appointment_time} (Token #${app.token_number}) has been confirmed!`,
      });
    }

    // Trigger Automated Email Notification
    triggerAppointmentConfirmedEmail(pool, id).catch((err) =>
      console.error('[Email Trigger Error - Confirmed]:', err.message)
    );

    // Audit log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'CONFIRM_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: id,
      details: { previousStatus: 'PENDING', newStatus: 'CONFIRMED' },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: { id: parseInt(id, 10), status: 'CONFIRMED' },
      message: 'Appointment confirmed successfully',
    });
  } catch (error) {
    console.error('[Confirm Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to confirm appointment' });
  }
}

/**
 * POST /api/appointments/:id/reject
 * Doctor or Hospital Admin/Staff rejects a PENDING appointment.
 */
export async function rejectAppointment(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const rejectReason = (reason || '').trim();

    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT a.*, p.user_id AS patient_user_id, dp.user_id AS doc_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = rows[0];

    // Authorization
    if (req.user.role === 'DOCTOR') {
      if (app.doc_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only reject appointments assigned to you' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    if (app.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `Only PENDING appointments can be rejected. Current status is '${app.status}'.`,
      });
    }

    await pool.query(
      `UPDATE appointments
       SET status = 'REJECTED', cancellation_reason = ?, cancelled_by = ?,
           cancelled_at = NOW(), updated_at = NOW()
       WHERE id = ?`,
      [rejectReason || 'Appointment request declined', req.user.id, id]
    );

    // Notify patient
    if (app.patient_user_id) {
      await createNotification(pool, {
        hospitalId: app.hospital_id,
        recipientUserId: app.patient_user_id,
        type: 'APPOINTMENT_REJECTED',
        title: 'Appointment Request Declined',
        message: `Your appointment request for ${formatDateOnly(app.appointment_date)} at ${app.appointment_time} was declined. Reason: ${rejectReason || 'Unavailable'}.`,
      });
    }

    // Audit log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'REJECT_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: id,
      details: { previousStatus: 'PENDING', newStatus: 'REJECTED', reason: rejectReason },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: { id: parseInt(id, 10), status: 'REJECTED', reason: rejectReason },
      message: 'Appointment rejected successfully',
    });
  } catch (error) {
    console.error('[Reject Appointment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to reject appointment' });
  }
}

/**
 * Valid Status State Machine Transitions:
 * PENDING     -> CONFIRMED, REJECTED, CANCELLED
 * CONFIRMED   -> IN_WAITING, CANCELLED
 * IN_WAITING  -> IN_PROGRESS, CANCELLED
 * IN_PROGRESS -> COMPLETED, ADMITTED
 * COMPLETED   -> ADMITTED
 */
const VALID_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['IN_WAITING', 'CANCELLED'],
  IN_WAITING: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'ADMITTED'],
  COMPLETED: ['ADMITTED'],
  REJECTED: [],
  CANCELLED: [],
  ADMITTED: [],
  RESCHEDULED: ['PENDING', 'CONFIRMED'],
};

/**
 * PATCH /api/appointments/:id/status
 * Update appointment status according to the valid workflow state machine.
 */
export async function updateAppointmentStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, cancellationReason, reason } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: 'Target status is required' });
    }

    const targetStatus = status.toUpperCase();
    if (!VALID_STATUSES.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status '${targetStatus}'. Allowed: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT a.*, p.user_id AS patient_user_id, dp.user_id AS doc_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = rows[0];

    // Authorization checks
    if (req.user.role === 'PATIENT') {
      return res.status(403).json({
        success: false,
        message: 'Patients cannot directly alter clinical appointment statuses. Use cancel or reschedule instead.',
      });
    }

    if (req.user.role === 'DOCTOR') {
      if (app.doc_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only update your assigned appointments' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Workflow state machine validation
    const allowed = VALID_TRANSITIONS[app.status] || [];
    if (!allowed.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Invalid status transition from '${app.status}' to '${targetStatus}'. Allowed transitions: [${allowed.join(', ')}]`,
      });
    }

    // Rule: Cannot mark appointment as COMPLETED without submitting its consultation
    if (targetStatus === 'COMPLETED') {
      const [consultRows] = await pool.query(
        "SELECT id, status FROM consultations WHERE appointment_id = ? AND status = 'COMPLETED'",
        [id]
      );
      if (consultRows.length === 0) {
        return res.status(400).json({
          success: false,
          code: 'CONSULTATION_REQUIRED',
          message: 'Cannot mark appointment as Completed without submitting its consultation',
        });
      }
    }

    // Cancellation fields
    const isCancelling = targetStatus === 'CANCELLED' || targetStatus === 'REJECTED';
    const cancelReason = (cancellationReason || reason || '').trim();

    if (isCancelling) {
      await pool.query(
        `UPDATE appointments
         SET status = ?, cancellation_reason = ?, cancelled_by = ?, cancelled_at = NOW(), updated_at = NOW()
         WHERE id = ?`,
        [targetStatus, cancelReason || 'Status transitioned', req.user.id, id]
      );
    } else {
      await pool.query(
        'UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?',
        [targetStatus, id]
      );
    }

    // Notifications for patient
    if (app.patient_user_id) {
      let notifTitle = `Appointment ${targetStatus}`;
      let notifMsg = `Your appointment status has been updated to ${targetStatus}.`;

      if (targetStatus === 'IN_WAITING') {
        notifTitle = 'OPD Check-In Verified';
        notifMsg = `You are checked in for consultation with your doctor (Token #${app.token_number}). Please wait in the waiting lounge.`;
      } else if (targetStatus === 'IN_PROGRESS') {
        notifTitle = 'Consultation Started';
        notifMsg = `Doctor has called Token #${app.token_number}. Please proceed to the consultation room.`;
      } else if (targetStatus === 'COMPLETED') {
        notifTitle = 'Consultation Completed';
        notifMsg = 'Your consultation has been completed. Prescriptions and medical records are available in your portal.';
      } else if (targetStatus === 'ADMITTED') {
        notifTitle = 'Inpatient Admission Recommended';
        notifMsg = 'Your doctor has recommended inpatient admission. Please coordinate with hospital reception.';
      }

      await createNotification(pool, {
        hospitalId: app.hospital_id,
        recipientUserId: app.patient_user_id,
        type: `APPOINTMENT_${targetStatus}`,
        title: notifTitle,
        message: notifMsg,
      });
    }

    // Trigger Automated Email Notifications on status transition
    if (targetStatus === 'CONFIRMED') {
      triggerAppointmentConfirmedEmail(pool, id).catch((err) =>
        console.error('[Email Trigger Error - Confirmed]:', err.message)
      );
    } else if (isCancelling) {
      triggerAppointmentCancelledEmail(pool, id, cancelReason, false).catch((err) =>
        console.error('[Email Trigger Error - Cancelled]:', err.message)
      );
    }

    // Audit log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'UPDATE_APPOINTMENT_STATUS',
      entityType: 'APPOINTMENT',
      entityId: id,
      details: {
        previousStatus: app.status,
        newStatus: targetStatus,
        reason: cancelReason,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        status: targetStatus,
        previousStatus: app.status,
      },
      message: `Appointment status updated to ${targetStatus} successfully`,
    });
  } catch (error) {
    console.error('[Update Appointment Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update appointment status' });
  }
}

/**
 * PATCH /api/appointments/:id/payment
 * Update consultation fee payment status (e.g. from PENDING to COMPLETED).
 * Authorized for STAFF and HOSPITAL_ADMIN.
 */
export async function updateAppointmentPayment(req, res) {
  try {
    const { id } = req.params;
    const { paymentStatus, paymentMethod, transactionReference } = req.body;

    const targetStatus = (paymentStatus || 'COMPLETED').toUpperCase();
    const method = (paymentMethod || 'CASH').toUpperCase();
    const ref = (transactionReference || '').trim();

    if (!['PENDING', 'COMPLETED'].includes(targetStatus)) {
      return res.status(400).json({ success: false, message: 'Payment status must be PENDING or COMPLETED' });
    }

    const pool = getDbPool();

    // Check appointment and tenant
    const [appRows] = await pool.query(
      'SELECT id, hospital_id FROM appointments WHERE id = ?',
      [id]
    );

    if (appRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = appRows[0];

    if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Find consultation bill
    const [billRows] = await pool.query(
      'SELECT id, payment_status, total_amount, bill_number FROM consultation_bills WHERE appointment_id = ?',
      [id]
    );

    if (billRows.length === 0) {
      return res.status(404).json({ success: false, message: 'No consultation bill found for this appointment' });
    }

    const bill = billRows[0];

    // Idempotency check: reject duplicate completion
    if (bill.payment_status === 'COMPLETED' && targetStatus === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        code: 'PAYMENT_ALREADY_COMPLETED',
        message: 'Consultation bill is already marked as COMPLETED',
        data: {
          billId: bill.id,
          billNumber: bill.bill_number,
          paymentStatus: bill.payment_status,
        },
      });
    }

    const paidAt = targetStatus === 'COMPLETED' ? new Date() : null;
    const receivedBy = targetStatus === 'COMPLETED' ? req.user.id : null;

    await pool.query(
      `UPDATE consultation_bills
       SET payment_status = ?, payment_method = ?, transaction_reference = ?,
           paid_at = ?, billed_by = ?, received_by = ?, updated_at = NOW()
       WHERE id = ?`,
      [
        targetStatus,
        VALID_PAYMENT_METHODS.includes(method) ? method : 'CASH',
        ref || null,
        paidAt,
        req.user.id,
        receivedBy,
        bill.id,
      ]
    );

    // Asynchronously trigger payment confirmation email if completed
    if (targetStatus === 'COMPLETED') {
      triggerConsultationPaymentEmail(pool, bill.id).catch((err) =>
        console.error('[Email Trigger Error - Consultation Bill]:', err.message)
      );
    }

    // Audit log
    await logActivity(pool, {
      hospitalId: app.hospital_id,
      userId: req.user.id,
      action: 'UPDATE_CONSULTATION_PAYMENT',
      entityType: 'CONSULTATION_BILL',
      entityId: bill.id,
      details: {
        appointmentId: id,
        billNumber: bill.bill_number,
        previousPaymentStatus: bill.payment_status,
        newPaymentStatus: targetStatus,
        paymentMethod: method,
        transactionReference: ref,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        appointmentId: parseInt(id, 10),
        billId: bill.id,
        billNumber: bill.bill_number,
        paymentStatus: targetStatus,
        paymentMethod: method,
        paidAt,
      },
      message: `Consultation fee marked as ${targetStatus}`,
    });
  } catch (error) {
    console.error('[Update Appointment Payment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update consultation fee payment' });
  }
}

/**
 * POST /api/appointments/process-timeouts
 * Evaluates pending appointments and automatically applies doctor acceptance timeout rules.
 * Online portal appointments in PENDING status whose scheduled appointment time has passed
 * without acceptance are transitioned to REJECTED with timeout reason.
 */
export async function processDoctorTimeouts(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.hospitalId;

    let hospCondition = '';
    const params = [];
    if (hospitalId) {
      hospCondition = 'AND a.hospital_id = ?';
      params.push(hospitalId);
    }

    // Find pending appointments whose appointment datetime is past
    const [expiredRows] = await pool.query(
      `SELECT a.id, a.hospital_id, a.patient_id, a.appointment_date, a.appointment_time,
              p.user_id AS patient_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       WHERE a.status = 'PENDING'
         AND CONCAT(a.appointment_date, ' ', a.appointment_time) < NOW()
         ${hospCondition}`,
      params
    );

    let processedCount = 0;
    for (const app of expiredRows) {
      await pool.query(
        `UPDATE appointments
         SET status = 'REJECTED', cancellation_reason = 'Doctor acceptance timeout expired',
             cancelled_at = NOW(), updated_at = NOW()
         WHERE id = ?`,
        [app.id]
      );

      if (app.patient_user_id) {
        await createNotification(pool, {
          hospitalId: app.hospital_id,
          recipientUserId: app.patient_user_id,
          type: 'APPOINTMENT_TIMEOUT_EXPIRED',
          title: 'Appointment Request Expired',
          message: `Your appointment request for ${formatDateOnly(app.appointment_date)} at ${app.appointment_time} expired without doctor confirmation. Please rebook or contact reception.`,
        });
      }

      processedCount++;
    }

    return res.status(200).json({
      success: true,
      data: {
        processedCount,
        expiredAppointments: expiredRows.map((r) => r.id),
      },
      message: `Successfully processed ${processedCount} timed-out pending appointments`,
    });
  } catch (error) {
    console.error('[Process Doctor Timeouts Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to process doctor acceptance timeouts' });
  }
}

/**
 * POST /api/appointments/send-reminders
 * Dispatches 24-hour appointment reminders to patients with upcoming confirmed appointments.
 */
export async function sendAppointmentReminders(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.hospitalId;

    let hospCondition = '';
    const params = [];
    if (hospitalId) {
      hospCondition = 'AND a.hospital_id = ?';
      params.push(hospitalId);
    }

    // Look for confirmed appointments scheduled within the next 24 hours
    // (appointment datetime between NOW() and NOW() + INTERVAL 24 HOUR)
    const [upcoming] = await pool.query(
      `SELECT a.id, a.hospital_id, a.patient_id, a.appointment_date, a.appointment_time,
              a.token_number, p.user_id AS patient_user_id,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       WHERE a.status = 'CONFIRMED'
         AND CONCAT(a.appointment_date, ' ', a.appointment_time) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 24 HOUR)
         ${hospCondition}`,
      params
    );

    let sentCount = 0;
    for (const app of upcoming) {
      if (app.patient_user_id) {
        // Check if reminder was already created today to avoid duplicates
        const [existing] = await pool.query(
          `SELECT id FROM notification_records
           WHERE recipient_user_id = ? AND notification_type = 'APPOINTMENT_REMINDER_24H'
             AND message LIKE ? AND DATE(created_at) = CURDATE()`,
          [app.patient_user_id, `%#${app.token_number}%`]
        );

        if (existing.length === 0) {
          await createNotification(pool, {
            hospitalId: app.hospital_id,
            recipientUserId: app.patient_user_id,
            type: 'APPOINTMENT_REMINDER_24H',
            title: 'Upcoming Appointment Reminder',
            message: `Reminder: You have an appointment tomorrow with Dr. ${app.doctor_name} at ${app.appointment_time} (Token #${app.token_number}).`,
          });
          sentCount++;
        }
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        upcomingCount: upcoming.length,
        remindersSent: sentCount,
      },
      message: `Sent ${sentCount} appointment reminders for next 24 hours`,
    });
  } catch (error) {
    console.error('[Send Appointment Reminders Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to send appointment reminders' });
  }
}
