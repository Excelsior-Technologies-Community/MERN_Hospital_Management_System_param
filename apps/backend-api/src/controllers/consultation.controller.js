import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';
import {
  triggerAppointmentCompletedEmail,
  triggerFollowUpEmail,
} from '../services/email/email.service.js';

const VALID_CONDITIONS = [
  'Stable',
  'Critical',
  'Improving',
  'Ready for Discharge',
];

const CONDITION_MAP = {
  STABLE: 'Stable',
  CRITICAL: 'Critical',
  IMPROVING: 'Improving',
  READY_FOR_DISCHARGE: 'Ready for Discharge',
  'READY FOR DISCHARGE': 'Ready for Discharge',
  Stable: 'Stable',
  Critical: 'Critical',
  Improving: 'Improving',
  'Ready for Discharge': 'Ready for Discharge',
};

const VALID_MEAL_TIMINGS = ['BEFORE_MEAL', 'AFTER_MEAL', 'WITH_MEAL', 'ANYTIME'];

const MEAL_TIMING_MAP = {
  'Before Meal': 'BEFORE_MEAL',
  'After Meal': 'AFTER_MEAL',
  'With Meal': 'WITH_MEAL',
  'Any Time': 'ANYTIME',
  BEFORE_MEAL: 'BEFORE_MEAL',
  AFTER_MEAL: 'AFTER_MEAL',
  WITH_MEAL: 'WITH_MEAL',
  ANYTIME: 'ANYTIME',
};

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
 * Helper to check if a date is in the past
 */
function isPastDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d, 23, 59, 59);
  const now = new Date();
  return target < now;
}

/**
 * Helper to check if date exceeds 3-month window
 */
function isBeyondThreeMonths(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  return target > maxDate;
}

/**
 * Helper to insert notification record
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
 * Helper to generate a unique bill number per hospital
 */
async function generateBillNumber(conn, hospitalId) {
  const [hospRows] = await conn.query('SELECT code FROM hospitals WHERE id = ?', [hospitalId]);
  const code = hospRows[0]?.code || 'HOSP';
  const year = new Date().getFullYear();
  const prefix = `${code}-CB-${year}-`;

  const [countRows] = await conn.query(
    'SELECT COUNT(*) AS total FROM consultation_bills WHERE hospital_id = ? AND bill_number LIKE ?',
    [hospitalId, `${prefix}%`]
  );
  let nextSeq = (countRows[0]?.total || 0) + 1;
  let candidate = `${prefix}${String(nextSeq).padStart(5, '0')}`;

  while (true) {
    const [exist] = await conn.query(
      'SELECT id FROM consultation_bills WHERE hospital_id = ? AND bill_number = ?',
      [hospitalId, candidate]
    );
    if (exist.length === 0) break;
    nextSeq++;
    candidate = `${prefix}${String(nextSeq).padStart(5, '0')}`;
  }

  return candidate;
}

/**
 * Helper to parse BP string into systolic and diastolic numbers
 */
function parseBloodPressure(bpStr) {
  if (!bpStr) return { systolic: null, diastolic: null };
  const parts = String(bpStr).trim().split('/');
  if (parts.length === 2) {
    const sys = parseInt(parts[0], 10);
    const dia = parseInt(parts[1], 10);
    if (!isNaN(sys) && !isNaN(dia)) {
      return { systolic: sys, diastolic: dia };
    }
  }
  return { systolic: null, diastolic: null };
}

/**
 * GET /api/consultations/medicines
 * Retrieve prescribable medicines for the doctor's hospital tenant.
 * Only medicines that are:
 *  - Active
 *  - Linked to an active medicine category (and active global category if mapped)
 *  - Non-expired (batches with expiry_date > CURDATE())
 *  - Available in sufficient stock (sum of non-expired quantity > 0)
 */
export async function getPrescribableMedicines(req, res) {
  try {
    const pool = getDbPool();
    let hospitalId = req.user.hospitalId;

    if (!hospitalId && req.user.role === 'DOCTOR') {
      const [dp] = await pool.query('SELECT hospital_id FROM doctor_profiles WHERE user_id = ?', [req.user.id]);
      if (dp.length > 0) hospitalId = dp[0].hospital_id;
    }

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { search } = req.query;
    let query = `
      SELECT 
        m.id,
        m.hospital_id,
        m.category_id,
        m.sku,
        m.brand_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        m.manufacturer,
        hmc.category_name,
        COALESCE(SUM(mi.quantity_in_stock), 0) AS available_stock,
        MIN(mi.expiry_date) AS earliest_expiry,
        ROUND(AVG(mi.unit_price), 2) AS unit_price
      FROM medicines m
      JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
      LEFT JOIN global_medicine_categories gmc ON hmc.global_category_id = gmc.id
      JOIN medicine_inventory mi ON m.id = mi.medicine_id
      WHERE m.hospital_id = ?
        AND m.is_active = 1
        AND hmc.is_active = 1
        AND (gmc.is_active = 1 OR gmc.id IS NULL)
        AND mi.expiry_date > CURDATE()
        AND mi.quantity_in_stock > 0
    `;

    const params = [hospitalId];

    if (search && search.trim()) {
      query += ` AND (m.brand_name LIKE ? OR m.generic_name LIKE ? OR m.sku LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    query += `
      GROUP BY m.id, m.hospital_id, m.category_id, m.sku, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.manufacturer, hmc.category_name
      HAVING available_stock > 0
      ORDER BY m.brand_name ASC
    `;

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: `Found ${rows.length} prescribable medicines`,
    });
  } catch (error) {
    console.error('[Get Prescribable Medicines Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve prescribable medicines' });
  }
}

/**
 * GET /api/consultations/appointment/:appointmentId
 * Retrieve an appointment and its consultation details.
 */
export async function getAppointmentConsultation(req, res) {
  try {
    const { appointmentId } = req.params;
    const pool = getDbPool();

    // 1. Fetch appointment details with patient and doctor profiles
    const [appRows] = await pool.query(
      `SELECT 
        a.*,
        p.id AS patient_profile_id,
        p.uhid,
        p.user_id AS patient_user_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.blood_group AS patient_blood_group,
        p.phone AS patient_phone,
        p.email AS patient_email,
        dp.id AS doctor_profile_id,
        dp.user_id AS doctor_user_id,
        dp.specialization AS doctor_specialization,
        dp.qualification AS doctor_qualification,
        dp.consultation_fee,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        COALESCE(hd.custom_name, gd.name) AS department_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (appRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const app = appRows[0];

    // Authorization & tenant isolation
    if (req.user.role === 'PATIENT') {
      if (app.patient_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own consultations' });
      }
    } else if (req.user.role === 'DOCTOR') {
      if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
        return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
      }
      if (app.doctor_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You are not the assigned doctor for this appointment' });
      }
    } else {
      // HOSPITAL_ADMIN & STAFF
      if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
        return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
      }
    }

    // 2. Fetch consultation record if exists
    const [cRows] = await pool.query(
      `SELECT * FROM consultations WHERE appointment_id = ?`,
      [appointmentId]
    );

    let consultation = null;

    if (cRows.length > 0) {
      const c = cRows[0];

      // Fetch prescriptions linked to this consultation
      const [rxRows] = await pool.query(
        `SELECT * FROM prescriptions WHERE consultation_id = ? OR appointment_id = ?`,
        [c.id, appointmentId]
      );

      const prescriptions = [];
      for (const rx of rxRows) {
        const [items] = await pool.query(
          `SELECT 
            pi.*,
            m.brand_name,
            m.generic_name,
            m.strength,
            m.dosage_form,
            m.sku
           FROM prescription_items pi
           JOIN medicines m ON pi.medicine_id = m.id
           WHERE pi.prescription_id = ?`,
          [rx.id]
        );
        prescriptions.push({
          ...rx,
          items,
        });
      }

      // Fetch follow-up record
      const [fuRows] = await pool.query(
        `SELECT fu.*, 
                a_fu.appointment_date AS scheduled_date,
                a_fu.appointment_time AS scheduled_time,
                a_fu.token_number AS scheduled_token,
                a_fu.status AS appointment_status
         FROM follow_ups fu
         LEFT JOIN appointments a_fu ON fu.follow_up_appointment_id = a_fu.id
         WHERE fu.consultation_id = ? OR fu.original_appointment_id = ?`,
        [c.id, appointmentId]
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
      [appointmentId]
    );

    if (consultation) {
      consultation.investigations = invRows;
    }

    return res.status(200).json({
      success: true,
      data: {
        appointment: { ...app, investigations: invRows },
        consultation,
      },
      message: 'Appointment consultation details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Appointment Consultation Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve consultation details' });
  }
}

/**
 * POST /api/consultations
 * Create and submit Daily Consultation for an appointment.
 * Only the assigned doctor can create and submit the consultation for that appointment.
 */
export async function createOrSubmitConsultation(req, res) {
  const pool = getDbPool();
  let conn = null;

  try {
    const {
      appointmentId,
      bloodPressure,
      temperature,
      spo2,
      heartRate,
      clinicalDescription,
      patientCondition,
      status = 'COMPLETED',
      notes,
      prescriptions = [],
      followUp,
      investigations = [],
      labTests = [],
      investigationTestIds = [],
    } = req.body;

    if (!appointmentId) {
      return res.status(400).json({ success: false, message: 'appointmentId is required' });
    }

    // 1. Doctor authorization verification
    if (req.user.role !== 'DOCTOR') {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ROLE',
        message: 'Only registered doctors can create and submit consultations',
      });
    }

    const [docRows] = await pool.query(
      `SELECT dp.id, dp.hospital_id, dp.hospital_department_id, dp.consultation_fee, dp.user_id,
              u.first_name, u.last_name
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       WHERE dp.user_id = ?`,
      [req.user.id]
    );

    if (docRows.length === 0) {
      return res.status(403).json({ success: false, message: 'Doctor profile not found for authenticated account' });
    }

    const doctorProfile = docRows[0];
    const hospitalId = doctorProfile.hospital_id;

    // 2. Appointment verification & ownership check
    const [appRows] = await pool.query(
      `SELECT a.*, p.user_id AS patient_user_id, p.first_name AS patient_first_name, p.last_name AS patient_last_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (appRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const appointment = appRows[0];

    // Hospital tenant isolation
    if (appointment.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Only assigned doctor can submit consultation
    if (appointment.doctor_id !== doctorProfile.id) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_DOCTOR',
        message: 'Access denied: Only the assigned doctor can create and submit consultation for this appointment',
      });
    }

    // Check for duplicate consultation
    const [existingConsultation] = await pool.query(
      'SELECT id, status FROM consultations WHERE appointment_id = ?',
      [appointmentId]
    );

    if (existingConsultation.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_CONSULTATION',
        message: 'A consultation has already been submitted for this appointment',
      });
    }

    // Appointment must be in IN_PROGRESS status to submit consultation
    if (appointment.status !== 'IN_PROGRESS' && appointment.status !== 'CONFIRMED') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_APPOINTMENT_STATUS',
        message: `Consultation can only be submitted for appointments that are IN_PROGRESS (current status: ${appointment.status})`,
      });
    }

    // 3. Mandatory clinical fields validation
    const bpStr = (bloodPressure || '').toString().trim();
    if (!bpStr) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: 'Blood Pressure (BP) is mandatory',
      });
    }

    const tempNum = parseFloat(temperature !== undefined ? temperature : req.body.temperatureF);
    if (isNaN(tempNum) || tempNum <= 0) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: 'Temperature is mandatory and must be a valid positive number',
      });
    }

    const spo2Num = parseInt(spo2 !== undefined ? spo2 : req.body.spo2Percentage, 10);
    if (isNaN(spo2Num) || spo2Num < 0 || spo2Num > 100) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: 'SpO2 percentage is mandatory and must be between 0 and 100',
      });
    }

    const hrNum = parseInt(heartRate, 10);
    if (isNaN(hrNum) || hrNum <= 0) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: 'Heart Rate (pulse) is mandatory and must be a valid positive integer',
      });
    }

    const clinicalDesc = (clinicalDescription || '').toString().trim();
    if (!clinicalDesc) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: 'Clinical Description is mandatory',
      });
    }

    const normalizedCondition = CONDITION_MAP[patientCondition];
    if (!normalizedCondition || !VALID_CONDITIONS.includes(normalizedCondition)) {
      return res.status(400).json({
        success: false,
        code: 'MANDATORY_FIELD_MISSING',
        message: `Patient condition is mandatory. Allowed values: ${VALID_CONDITIONS.join(', ')}`,
      });
    }

    // 4. Validate Prescription Items if provided
    const validatedRxItems = [];
    if (Array.isArray(prescriptions) && prescriptions.length > 0) {
      for (const item of prescriptions) {
        if (!item.medicineId) {
          return res.status(400).json({
            success: false,
            code: 'INVALID_PRESCRIPTION_ITEM',
            message: 'Medicine selection is required for each prescription item',
          });
        }

        // Query medicine and verify active, category active, belonging to hospital
        const [medRows] = await pool.query(
          `SELECT m.*, hmc.category_name, hmc.is_active AS cat_is_active,
                  gmc.is_active AS global_cat_is_active
           FROM medicines m
           JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
           LEFT JOIN global_medicine_categories gmc ON hmc.global_category_id = gmc.id
           WHERE m.id = ? AND m.hospital_id = ?`,
          [item.medicineId, hospitalId]
        );

        if (medRows.length === 0) {
          return res.status(400).json({
            success: false,
            code: 'MEDICINE_NOT_FOUND',
            message: `Selected medicine ID #${item.medicineId} is not found in your hospital inventory`,
          });
        }

        const med = medRows[0];

        // Active status check
        if (!med.is_active) {
          return res.status(400).json({
            success: false,
            code: 'INACTIVE_MEDICINE',
            message: `Medicine "${med.brand_name}" is currently inactive and cannot be prescribed`,
          });
        }

        // Category active check
        if (!med.cat_is_active || (med.global_cat_is_active !== null && !med.global_cat_is_active)) {
          return res.status(400).json({
            success: false,
            code: 'INACTIVE_CATEGORY',
            message: `Medicine category for "${med.brand_name}" is inactive`,
          });
        }

        // Available non-expired stock check
        const [invRows] = await pool.query(
          `SELECT COALESCE(SUM(quantity_in_stock), 0) AS total_available
           FROM medicine_inventory
           WHERE medicine_id = ? AND hospital_id = ? AND expiry_date > CURDATE() AND quantity_in_stock > 0`,
          [med.id, hospitalId]
        );

        const availableStock = invRows[0]?.total_available || 0;
        if (availableStock <= 0) {
          return res.status(400).json({
            success: false,
            code: 'MEDICINE_OUT_OF_STOCK_OR_EXPIRED',
            message: `Medicine "${med.brand_name}" has expired or has 0 available non-expired stock`,
          });
        }

        // Validate frequency
        const freq = (item.frequency || '').toString().trim();
        if (!freq) {
          return res.status(400).json({
            success: false,
            code: 'MANDATORY_FIELD_MISSING',
            message: `Frequency is required for medicine "${med.brand_name}"`,
          });
        }

        // Validate duration
        const duration = parseInt(item.durationDays || item.duration, 10);
        if (isNaN(duration) || duration <= 0) {
          return res.status(400).json({
            success: false,
            code: 'MANDATORY_FIELD_MISSING',
            message: `Duration (in days) must be a positive number for "${med.brand_name}"`,
          });
        }

        // Validate meal timing (Before Meal / After Meal)
        const rawMealTiming = item.mealTiming || item.meal_timing || item.instructions;
        const normalizedMealTiming = MEAL_TIMING_MAP[rawMealTiming] || 'AFTER_MEAL';
        if (!rawMealTiming) {
          return res.status(400).json({
            success: false,
            code: 'MANDATORY_FIELD_MISSING',
            message: `Meal timing (Before Meal / After Meal) is required for "${med.brand_name}"`,
          });
        }

        // Quantity calculation / validation
        const qty = parseInt(item.totalQuantity || item.quantity || (duration * 2), 10);
        if (isNaN(qty) || qty <= 0) {
          return res.status(400).json({
            success: false,
            code: 'INVALID_QUANTITY',
            message: `Prescribed quantity must be greater than 0 for "${med.brand_name}"`,
          });
        }

        if (qty > availableStock) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_STOCK',
            message: `Prescribed quantity (${qty}) exceeds available non-expired stock (${availableStock}) for "${med.brand_name}"`,
          });
        }

        validatedRxItems.push({
          medicineId: med.id,
          dosage: item.dosage || med.strength || '1 tablet',
          frequency: freq,
          durationDays: duration,
          totalQuantity: qty,
          mealTiming: normalizedMealTiming,
          instructions: item.instructions || `${normalizedMealTiming === 'BEFORE_MEAL' ? 'Before Meal' : 'After Meal'}`,
        });
      }
    }

    // 4b. Validate Investigation / Laboratory tests if provided
    const validatedLabTests = [];
    const rawLabList = (investigations && investigations.length > 0)
      ? investigations
      : (labTests && labTests.length > 0)
      ? labTests
      : (investigationTestIds || []);

    if (Array.isArray(rawLabList) && rawLabList.length > 0) {
      for (const item of rawLabList) {
        const testId = typeof item === 'object' ? item.hospitalLabTestId || item.testId || item.id : parseInt(item, 10);
        if (!testId || isNaN(testId)) continue;

        const [tRows] = await pool.query(
          `SELECT hlt.*, glt.test_name, glt.is_active AS master_is_active
           FROM hospital_lab_tests hlt
           JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
           WHERE hlt.id = ? AND hlt.hospital_id = ?`,
          [testId, hospitalId]
        );

        if (tRows.length === 0) {
          return res.status(400).json({
            success: false,
            code: 'INVALID_LAB_TEST',
            message: `Laboratory test ID ${testId} is not available in your hospital`,
          });
        }

        const test = tRows[0];

        if (!test.is_available) {
          return res.status(400).json({
            success: false,
            code: 'TEST_UNAVAILABLE',
            message: `Laboratory test "${test.test_name}" is currently disabled for this hospital`,
          });
        }

        if (!test.master_is_active) {
          return res.status(400).json({
            success: false,
            code: 'INACTIVE_MASTER_TEST',
            message: `Master laboratory test "${test.test_name}" is currently inactive`,
          });
        }

        validatedLabTests.push(test);
      }
    }

    // 5. Validate Follow-up Details if provided
    let hasFollowUp = false;
    let followUpDateStr = '';
    let followUpTimeStr = '';
    let followUpNotesStr = '';

    if (followUp && (followUp.date || followUp.followUpDate)) {
      hasFollowUp = true;
      followUpDateStr = formatDateOnly(followUp.date || followUp.followUpDate);
      followUpTimeStr = followUp.time || followUp.followUpTime || '10:00:00';
      followUpNotesStr = (followUp.notes || '').toString().trim();

      if (!followUpDateStr) {
        return res.status(400).json({ success: false, message: 'Valid follow-up date is required' });
      }

      if (isPastDate(followUpDateStr)) {
        return res.status(400).json({
          success: false,
          code: 'PAST_DATE_RESTRICTION',
          message: 'Follow-up appointments cannot be scheduled in the past or today. Please select a future date.',
        });
      }

      if (isBeyondThreeMonths(followUpDateStr)) {
        return res.status(400).json({
          success: false,
          code: 'THREE_MONTH_LIMIT_EXCEEDED',
          message: 'Follow-up appointments cannot be scheduled beyond the 3-month (90 days) advance window',
        });
      }

      // Check slot double booking for doctor
      const [slotConflict] = await pool.query(
        `SELECT id FROM appointments 
         WHERE doctor_id = ? 
           AND appointment_date = ? 
           AND appointment_time = ? 
           AND status NOT IN ('CANCELLED', 'REJECTED')`,
        [doctorProfile.id, followUpDateStr, followUpTimeStr]
      );

      if (slotConflict.length > 0) {
        return res.status(409).json({
          success: false,
          code: 'SLOT_ALREADY_BOOKED',
          message: `Doctor already has an appointment booked on ${followUpDateStr} at ${followUpTimeStr}`,
        });
      }
    }

    // 6. Execute atomic database transaction
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const { systolic, diastolic } = parseBloodPressure(bpStr);

    // A. Insert into consultations table
    const [cResult] = await conn.query(
      `INSERT INTO consultations (
        hospital_id, appointment_id, patient_id, doctor_id,
        visit_date_time, blood_pressure, blood_pressure_systolic, blood_pressure_diastolic,
        temperature_f, spo2_percentage, heart_rate, clinical_description,
        patient_condition, status, notes
      ) VALUES (?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`,
      [
        hospitalId,
        appointmentId,
        appointment.patient_id,
        doctorProfile.id,
        bpStr,
        systolic,
        diastolic,
        tempNum,
        spo2Num,
        hrNum,
        clinicalDesc,
        normalizedCondition,
        notes || null,
      ]
    );

    const consultationId = cResult.insertId;

    // B. Record in patient_vitals for historical patient charts
    await conn.query(
      `INSERT INTO patient_vitals (
        hospital_id, patient_id, recorded_by_user_id,
        blood_pressure_systolic, blood_pressure_diastolic,
        pulse_rate, temperature_f, spo2_percentage, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        hospitalId,
        appointment.patient_id,
        req.user.id,
        systolic,
        diastolic,
        hrNum,
        tempNum,
        spo2Num,
      ]
    );

    // C. Create Prescription & Prescription Items if prescribed
    let prescriptionId = null;
    if (validatedRxItems.length > 0) {
      const [rxResult] = await conn.query(
        `INSERT INTO prescriptions (
          hospital_id, patient_id, doctor_id, appointment_id, consultation_id,
          diagnosis, clinical_notes, prescription_date, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE(), 'ACTIVE')`,
        [
          hospitalId,
          appointment.patient_id,
          doctorProfile.id,
          appointmentId,
          consultationId,
          clinicalDesc.substring(0, 200),
          notes || null,
        ]
      );

      prescriptionId = rxResult.insertId;

      for (const item of validatedRxItems) {
        await conn.query(
          `INSERT INTO prescription_items (
            prescription_id, medicine_id, dosage, frequency,
            duration_days, total_quantity, meal_timing, instructions
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            prescriptionId,
            item.medicineId,
            item.dosage,
            item.frequency,
            item.durationDays,
            item.totalQuantity,
            item.mealTiming,
            item.instructions,
          ]
        );
      }
    }

    // D. Schedule Follow-up Appointment (stored in BOTH follow_ups and appointments)
    let followUpAppointmentId = null;
    let followUpId = null;

    if (hasFollowUp) {
      // Allocate next token number for doctor on followUpDateStr
      const [tokenRows] = await conn.query(
        `SELECT COALESCE(MAX(token_number), 0) + 1 AS next_token
         FROM appointments
         WHERE doctor_id = ? AND appointment_date = ?`,
        [doctorProfile.id, followUpDateStr]
      );
      const followUpToken = tokenRows[0].next_token;

      // Insert into appointments with default 'CONFIRMED' status
      const [appFuResult] = await conn.query(
        `INSERT INTO appointments (
          hospital_id, patient_id, doctor_id, hospital_department_id,
          appointment_date, appointment_time, token_number, status,
          appointment_type, parent_appointment_id, reason_for_visit,
          booked_via, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', 'FOLLOW_UP', ?, ?, 'WALK_IN_RECEPTION', ?)`,
        [
          hospitalId,
          appointment.patient_id,
          doctorProfile.id,
          appointment.hospital_department_id,
          followUpDateStr,
          followUpTimeStr,
          followUpToken,
          appointmentId,
          followUpNotesStr || `Follow-up visit for Token #${appointment.token_number}`,
          req.user.id,
        ]
      );

      followUpAppointmentId = appFuResult.insertId;

      // Create consultation bill for follow-up appointment
      const fuBillNumber = await generateBillNumber(conn, hospitalId);
      const consultationFee = parseFloat(doctorProfile.consultation_fee) || 0.0;

      await conn.query(
        `INSERT INTO consultation_bills (
          hospital_id, appointment_id, patient_id, doctor_id,
          bill_number, bill_date, consultation_fee, discount_amount,
          tax_amount, total_amount, payment_method, payment_status,
          billed_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.00, 0.00, ?, 'CASH', 'PENDING', ?)`,
        [
          hospitalId,
          followUpAppointmentId,
          appointment.patient_id,
          doctorProfile.id,
          fuBillNumber,
          followUpDateStr,
          consultationFee,
          consultationFee,
          req.user.id,
        ]
      );

      // Insert into follow_ups table
      const [fuResult] = await conn.query(
        `INSERT INTO follow_ups (
          hospital_id, consultation_id, original_appointment_id,
          follow_up_appointment_id, patient_id, doctor_id,
          follow_up_date, follow_up_time, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
        [
          hospitalId,
          consultationId,
          appointmentId,
          followUpAppointmentId,
          appointment.patient_id,
          doctorProfile.id,
          followUpDateStr,
          followUpTimeStr,
          followUpNotesStr || null,
        ]
      );

      followUpId = fuResult.insertId;
    }

    // D2. Order Investigation / Laboratory Tests if requested
    const createdInvestigations = [];
    if (validatedLabTests.length > 0) {
      for (const test of validatedLabTests) {
        const [dup] = await conn.query(
          'SELECT id FROM patient_lab_tests WHERE appointment_id = ? AND hospital_lab_test_id = ?',
          [appointmentId, test.id]
        );
        if (dup.length === 0) {
          const [ins] = await conn.query(
            `INSERT INTO patient_lab_tests
             (hospital_id, patient_id, doctor_id, appointment_id, consultation_id,
              hospital_lab_test_id, order_date, test_status, payment_status, payment_method, amount_charged)
             VALUES (?, ?, ?, ?, ?, ?, NOW(), 'ORDERED', 'PENDING', 'CASH', ?)`,
            [hospitalId, appointment.patient_id, doctorProfile.id, appointmentId, consultationId, test.id, test.test_price]
          );
          createdInvestigations.push({ id: ins.insertId, testName: test.test_name, price: test.test_price });
        }
      }
    }

    // E. Transition original appointment to COMPLETED
    await conn.query(
      `UPDATE appointments
       SET status = 'COMPLETED', updated_at = NOW()
       WHERE id = ?`,
      [appointmentId]
    );

    // F. Patient notifications
    if (appointment.patient_user_id) {
      await createNotification(conn, {
        hospitalId,
        recipientUserId: appointment.patient_user_id,
        type: 'APPOINTMENT_COMPLETED',
        title: 'Consultation Completed',
        message: `Your consultation with Dr. ${doctorProfile.first_name} ${doctorProfile.last_name} has been completed. Prescriptions and medical instructions are now available in your portal.`,
      });

      if (hasFollowUp) {
        await createNotification(conn, {
          hospitalId,
          recipientUserId: appointment.patient_user_id,
          type: 'FOLLOW_UP_SCHEDULED',
          title: 'Follow-Up Appointment Scheduled',
          message: `Dr. ${doctorProfile.first_name} ${doctorProfile.last_name} has scheduled your follow-up appointment on ${followUpDateStr} at ${followUpTimeStr}. Status: Confirmed.`,
        });
      }
    }

    // G. Audit Log
    await logActivity(conn, {
      hospitalId,
      userId: req.user.id,
      action: 'SUBMIT_CONSULTATION',
      entityType: 'CONSULTATION',
      entityId: consultationId,
      details: {
        appointmentId,
        patientId: appointment.patient_id,
        doctorId: doctorProfile.id,
        hasPrescriptions: validatedRxItems.length > 0,
        prescriptionCount: validatedRxItems.length,
        hasFollowUp,
        followUpDate: followUpDateStr || null,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    await conn.commit();

    // Trigger Automated Email Notifications (decoupled from commit)
    triggerAppointmentCompletedEmail(pool, appointmentId).catch((err) =>
      console.error('[Email Trigger Error - Appointment Completed]:', err.message)
    );

    if (hasFollowUp && followUpId) {
      triggerFollowUpEmail(pool, followUpId).catch((err) =>
        console.error('[Email Trigger Error - Follow-Up]:', err.message)
      );
    }

    return res.status(201).json({
      success: true,
      data: {
        consultation: {
          id: consultationId,
          appointmentId,
          patientId: appointment.patient_id,
          doctorId: doctorProfile.id,
          status: 'COMPLETED',
          prescriptionId,
          prescriptionItemsCount: validatedRxItems.length,
          followUpId,
          followUpAppointmentId,
          investigationsCount: createdInvestigations.length,
          investigations: createdInvestigations,
        },
        consultationId,
        appointmentId,
        patientId: appointment.patient_id,
        doctorId: doctorProfile.id,
        status: 'COMPLETED',
        prescriptionId,
        prescriptionItemsCount: validatedRxItems.length,
        followUpId,
        followUpAppointmentId,
        investigationsCount: createdInvestigations.length,
        investigations: createdInvestigations,
        appointmentStatus: 'COMPLETED',
      },
      message: 'Consultation completed and prescription saved successfully',
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create / Submit Consultation Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit consultation' });
  } finally {
    if (conn) conn.release();
  }
}

/**
 * GET /api/consultations/:id
 * View full consultation details by consultation ID.
 */
export async function getConsultationById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        c.*,
        a.appointment_date,
        a.appointment_time,
        a.token_number,
        a.status AS appointment_status,
        a.reason_for_visit,
        p.uhid,
        p.user_id AS patient_user_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.blood_group AS patient_blood_group,
        p.phone AS patient_phone,
        p.email AS patient_email,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        dp.qualification AS doctor_qualification,
        dp.user_id AS doctor_user_id,
        COALESCE(hd.custom_name, gd.name) AS department_name
       FROM consultations c
       JOIN appointments a ON c.appointment_id = a.id
       JOIN patients p ON c.patient_id = p.id
       JOIN doctor_profiles dp ON c.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE c.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Consultation not found' });
    }

    const consult = rows[0];

    // Authorization & isolation
    if (req.user.role === 'PATIENT') {
      if (consult.patient_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own consultations' });
      }
    } else if (req.user.role === 'DOCTOR') {
      if (req.user.hospitalId && req.user.hospitalId !== consult.hospital_id) {
        return res.status(404).json({ success: false, message: 'Consultation not found in your hospital' });
      }
    } else {
      if (req.user.hospitalId && req.user.hospitalId !== consult.hospital_id) {
        return res.status(404).json({ success: false, message: 'Consultation not found in your hospital' });
      }
    }

    // Fetch prescriptions
    const [rxRows] = await pool.query(
      `SELECT * FROM prescriptions WHERE consultation_id = ?`,
      [consult.id]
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

    // Fetch follow up
    const [fuRows] = await pool.query(
      `SELECT fu.*, 
              a_fu.appointment_date AS scheduled_date,
              a_fu.appointment_time AS scheduled_time,
              a_fu.token_number AS scheduled_token,
              a_fu.status AS appointment_status
       FROM follow_ups fu
       LEFT JOIN appointments a_fu ON fu.follow_up_appointment_id = a_fu.id
       WHERE fu.consultation_id = ?`,
      [consult.id]
    );

    // Fetch investigation / laboratory test orders
    const [invRows] = await pool.query(
      `SELECT plt.*, glt.test_code, glt.test_name, glt.category, glt.sample_type, glt.normal_range, glt.units,
              lr.id AS report_id, lr.result_date, lr.conclusion, lr.report_file_url, lr.file_name AS report_file_name, lr.is_verified
       FROM patient_lab_tests plt
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       WHERE plt.appointment_id = ? OR plt.consultation_id = ?
       ORDER BY plt.id ASC`,
      [consult.appointment_id, consult.id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...consult,
        prescriptions,
        followUp: fuRows[0] || null,
        investigations: invRows,
      },
      message: 'Consultation details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Consultation By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve consultation' });
  }
}

/**
 * PUT /api/consultations/:id
 * Update consultation details where permitted (e.g. assigned doctor updating notes or clinical fields).
 */
export async function updateConsultation(req, res) {
  try {
    const { id } = req.params;
    const { bloodPressure, temperature, spo2, heartRate, clinicalDescription, patientCondition, notes } = req.body;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT c.*, dp.user_id AS doctor_user_id
       FROM consultations c
       JOIN doctor_profiles dp ON c.doctor_id = dp.id
       WHERE c.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Consultation not found' });
    }

    const c = rows[0];

    // Only assigned doctor can update
    if (req.user.role !== 'DOCTOR' || c.doctor_user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Only the assigned doctor can update this consultation' });
    }

    if (req.user.hospitalId && req.user.hospitalId !== c.hospital_id) {
      return res.status(404).json({ success: false, message: 'Consultation not found in your hospital' });
    }

    const { systolic, diastolic } = bloodPressure ? parseBloodPressure(bloodPressure) : { systolic: c.blood_pressure_systolic, diastolic: c.blood_pressure_diastolic };

    const updatedCondition = patientCondition ? (CONDITION_MAP[patientCondition] || c.patient_condition) : c.patient_condition;

    await pool.query(
      `UPDATE consultations
       SET blood_pressure = COALESCE(?, blood_pressure),
           blood_pressure_systolic = COALESCE(?, blood_pressure_systolic),
           blood_pressure_diastolic = COALESCE(?, blood_pressure_diastolic),
           temperature_f = COALESCE(?, temperature_f),
           spo2_percentage = COALESCE(?, spo2_percentage),
           heart_rate = COALESCE(?, heart_rate),
           clinical_description = COALESCE(?, clinical_description),
           patient_condition = ?,
           notes = COALESCE(?, notes),
           updated_at = NOW()
       WHERE id = ?`,
      [
        bloodPressure || null,
        systolic,
        diastolic,
        temperature ? parseFloat(temperature) : null,
        spo2 ? parseInt(spo2, 10) : null,
        heartRate ? parseInt(heartRate, 10) : null,
        clinicalDescription || null,
        updatedCondition,
        notes !== undefined ? notes : null,
        id,
      ]
    );

    await logActivity(pool, {
      hospitalId: c.hospital_id,
      userId: req.user.id,
      action: 'UPDATE_CONSULTATION',
      entityType: 'CONSULTATION',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: 'Consultation updated successfully',
    });
  } catch (error) {
    console.error('[Update Consultation Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update consultation' });
  }
}

/**
 * GET /api/consultations/patient/:patientId
 * Retrieve a patient's consultation history.
 * Authorized for the patient themselves, or hospital staff/doctor/admin within same hospital.
 */
export async function getPatientConsultationHistory(req, res) {
  try {
    const { patientId } = req.params;
    const pool = getDbPool();

    // Verify patient profile
    const [pRows] = await pool.query(
      'SELECT id, hospital_id, user_id, first_name, last_name, uhid FROM patients WHERE id = ?',
      [patientId]
    );

    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const patient = pRows[0];

    // Tenant and user authorization
    if (req.user.role === 'PATIENT') {
      if (patient.user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own consultation history' });
      }
    } else {
      if (req.user.hospitalId && req.user.hospitalId !== patient.hospital_id) {
        return res.status(404).json({ success: false, message: 'Patient not found in your hospital' });
      }
    }

    // Query all consultations for this patient
    const [consultations] = await pool.query(
      `SELECT 
        c.*,
        a.appointment_date,
        a.appointment_time,
        a.token_number,
        a.status AS appointment_status,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        COALESCE(hd.custom_name, gd.name) AS department_name
       FROM consultations c
       JOIN appointments a ON c.appointment_id = a.id
       JOIN doctor_profiles dp ON c.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_departments hd ON a.hospital_department_id = hd.id
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE c.patient_id = ?
       ORDER BY c.visit_date_time DESC`,
      [patientId]
    );

    // Fetch prescriptions and follow-up info for each consultation
    const results = [];
    for (const c of consultations) {
      const [rxRows] = await pool.query(
        `SELECT rx.id, rx.prescription_date, rx.status,
                (SELECT COUNT(*) FROM prescription_items WHERE prescription_id = rx.id) AS items_count
         FROM prescriptions rx
         WHERE rx.consultation_id = ?`,
        [c.id]
      );

      const [fuRows] = await pool.query(
        `SELECT fu.*, a_fu.status AS appointment_status
         FROM follow_ups fu
         LEFT JOIN appointments a_fu ON fu.follow_up_appointment_id = a_fu.id
         WHERE fu.consultation_id = ?`,
        [c.id]
      );

      const [invRows] = await pool.query(
        `SELECT plt.*, glt.test_code, glt.test_name, glt.category, glt.sample_type, glt.normal_range, glt.units,
                lr.id AS report_id, lr.result_date, lr.conclusion, lr.report_file_url, lr.file_name AS report_file_name, lr.is_verified
         FROM patient_lab_tests plt
         JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
         JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
         LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
         WHERE plt.appointment_id = ? OR plt.consultation_id = ?
         ORDER BY plt.id ASC`,
        [c.appointment_id, c.id]
      );

      results.push({
        ...c,
        prescriptions: rxRows,
        followUp: fuRows[0] || null,
        investigations: invRows,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        patient: {
          id: patient.id,
          name: `${patient.first_name} ${patient.last_name}`,
          uhid: patient.uhid,
        },
        consultations: results,
      },
      message: `Retrieved ${results.length} consultation records`,
    });
  } catch (error) {
    console.error('[Get Patient Consultation History Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve patient consultation history' });
  }
}

/**
 * GET /api/consultations/my-history
 * Convenience endpoint for logged-in PATIENT to view their consultation history.
 */
export async function getMyConsultationHistory(req, res) {
  try {
    const pool = getDbPool();
    const [pRows] = await pool.query(
      'SELECT id FROM patients WHERE user_id = ?',
      [req.user.id]
    );

    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found for authenticated account' });
    }

    req.params.patientId = pRows[0].id;
    return getPatientConsultationHistory(req, res);
  } catch (error) {
    console.error('[Get My Consultation History Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve your consultation history' });
  }
}
