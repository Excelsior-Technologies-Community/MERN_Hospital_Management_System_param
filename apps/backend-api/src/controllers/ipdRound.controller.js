import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';

/**
 * Helper to resolve hospital ID and doctor profile ID from authenticated user context
 */
async function resolveDoctorAndHospitalContext(pool, user) {
  let hospitalId = user.hospitalId || user.hospital_id;
  let doctorProfileId = null;

  if (user.role === 'DOCTOR') {
    const [dp] = await pool.query('SELECT id, hospital_id FROM doctor_profiles WHERE user_id = ?', [user.id]);
    if (dp.length > 0) {
      doctorProfileId = dp[0].id;
      if (!hospitalId) hospitalId = dp[0].hospital_id;
    }
  } else if (user.role === 'STAFF') {
    const [sp] = await pool.query('SELECT hospital_id FROM hospital_staff_profiles WHERE user_id = ?', [user.id]);
    if (sp.length > 0 && !hospitalId) {
      hospitalId = sp[0].hospital_id;
    }
  }

  return { hospitalId, doctorProfileId };
}

/**
 * Helper to parse Blood Pressure string "120/80" into systolic and diastolic numbers
 */
function parseBloodPressure(bp) {
  if (!bp || typeof bp !== 'string') return { systolic: null, diastolic: null };
  const parts = bp.trim().split('/');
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
 * Standardize round type string to enum key
 */
function normalizeRoundType(type) {
  if (!type) return 'MORNING_ROUND';
  const clean = String(type).trim().toUpperCase().replace(/\s+/g, '_');
  const valid = ['MORNING_ROUND', 'EVENING_VISIT', 'EMERGENCY_REVIEW', 'SPECIALIST_REVIEW', 'OTHER'];
  if (valid.includes(clean)) return clean;
  // Handle space variants
  if (clean === 'MORNING_ROUND' || clean === 'MORNING') return 'MORNING_ROUND';
  if (clean === 'EVENING_VISIT' || clean === 'EVENING') return 'EVENING_VISIT';
  if (clean === 'EMERGENCY_REVIEW' || clean === 'EMERGENCY') return 'EMERGENCY_REVIEW';
  if (clean === 'SPECIALIST_REVIEW' || clean === 'SPECIALIST') return 'SPECIALIST_REVIEW';
  if (clean === 'OTHER') return 'OTHER';
  return null;
}

/**
 * Standardize meal timing to enum key
 */
function normalizeMealTiming(timing) {
  if (!timing) return 'AFTER_MEAL';
  const clean = String(timing).trim().toUpperCase().replace(/\s+/g, '_');
  if (clean === 'BEFORE_MEAL' || clean === 'BEFORE' || clean === 'BEFORE_FOOD') return 'BEFORE_MEAL';
  if (clean === 'AFTER_MEAL' || clean === 'AFTER' || clean === 'AFTER_FOOD') return 'AFTER_MEAL';
  if (clean === 'WITH_MEAL' || clean === 'WITH_FOOD') return 'WITH_MEAL';
  if (clean === 'ANYTIME') return 'ANYTIME';
  return 'AFTER_MEAL';
}

/**
 * Estimate daily doses count from frequency text
 */
function estimateDailyDoses(freq) {
  if (!freq) return 1;
  const f = String(freq).toUpperCase().trim();
  if (f === 'OD' || f === 'ONCE DAILY' || f === '1-0-0' || f === '0-1-0' || f === '0-0-1') return 1;
  if (f === 'BD' || f === 'BID' || f === 'TWICE DAILY' || f === '1-0-1' || f === '1-1-0') return 2;
  if (f === 'TID' || f === 'TDS' || f === 'THRICE DAILY' || f === '1-1-1') return 3;
  if (f === 'QID' || f === 'FOUR TIMES DAILY' || f === '1-1-1-1') return 4;
  if (f === 'SOS' || f === 'AS NEEDED') return 1;
  return 2;
}

// ============================================================================
// 1. GET ADMITTED PATIENTS (DOCTOR / HOSPITAL WORKFLOW)
// ============================================================================

/**
 * GET /api/ipd-rounds/admissions
 * Query params: search, status (default: ADMITTED), wardId, myPatients (true/false), page, limit
 */
export async function getAdmittedPatients(req, res) {
  try {
    const pool = getDbPool();
    const { hospitalId, doctorProfileId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      search = '',
      status = 'ADMITTED',
      wardId,
      myPatients,
      page = 1,
      limit = 50,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['pa.hospital_id = ?'];
    const params = [hospitalId];

    if (status && status !== 'ALL') {
      conditions.push('pa.status = ?');
      params.push(status);
    }

    if (wardId) {
      conditions.push('pa.current_ward_id = ?');
      params.push(parseInt(wardId, 10));
    }

    // Filter by doctor's assigned patients if requested or default for doctor view
    if (myPatients === 'true' && doctorProfileId) {
      conditions.push('pa.admitting_doctor_id = ?');
      params.push(doctorProfileId);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(p.first_name LIKE ? OR p.last_name LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ? OR p.uhid LIKE ? OR pa.admission_number LIKE ? OR hw.name LIKE ? OR b.bed_number LIKE ?)'
      );
      params.push(term, term, term, term, term, term, term);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Total count for pagination
    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT pa.id) AS total
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Fetch admissions with patient, bed, doctor, and latest round condition
    const [rows] = await pool.query(
      `SELECT pa.id,
              pa.hospital_id,
              pa.patient_id,
              pa.admitting_doctor_id,
              pa.hospital_department_id,
              pa.appointment_id,
              pa.consultation_id,
              pa.admission_number,
              pa.admission_date,
              pa.admission_type,
              pa.admission_reason,
              pa.provisional_diagnosis,
              pa.status,
              pa.discharge_date,
              pa.discharge_summary,
              pa.current_ward_id,
              pa.current_bed_id,
              pa.created_at,
              pa.updated_at,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              p.phone AS patient_phone,
              p.blood_group AS patient_blood_group,
              CONCAT(doc_u.first_name, ' ', doc_u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              gd.code AS department_code,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              b.bed_number,
              b.daily_charge AS bed_daily_charge,
              (
                SELECT COUNT(*)
                FROM doctor_daily_rounds ddr
                WHERE ddr.admission_id = pa.id
              ) AS total_rounds_count,
              (
                SELECT ddr.patient_condition
                FROM doctor_daily_rounds ddr
                WHERE ddr.admission_id = pa.id
                ORDER BY ddr.round_date_time DESC, ddr.id DESC
                LIMIT 1
              ) AS latest_condition,
              (
                SELECT ddr.round_date_time
                FROM doctor_daily_rounds ddr
                WHERE ddr.admission_id = pa.id
                ORDER BY ddr.round_date_time DESC, ddr.id DESC
                LIMIT 1
              ) AS latest_round_date_time,
              (
                SELECT CONCAT(u2.first_name, ' ', u2.last_name)
                FROM doctor_daily_rounds ddr
                JOIN doctor_profiles dp2 ON ddr.doctor_id = dp2.id
                JOIN users u2 ON dp2.user_id = u2.id
                WHERE ddr.admission_id = pa.id
                ORDER BY ddr.round_date_time DESC, ddr.id DESC
                LIMIT 1
              ) AS latest_round_doctor_name
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users doc_u ON dp.user_id = doc_u.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       ${whereClause}
       ORDER BY pa.admission_date DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        admissions: rows,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Admitted Patients Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve admitted patients' });
  }
}

// ============================================================================
// 2. GET DAILY ROUNDS FOR AN ADMISSION (HISTORY)
// ============================================================================

/**
 * GET /api/ipd-rounds/admission/:admissionId
 * Returns chronological list of all daily rounds with prescriptions and vitals
 */
export async function getAdmissionRounds(req, res) {
  try {
    const { admissionId } = req.params;
    const pool = getDbPool();
    const { hospitalId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // 1. Fetch Admission & Verify Hospital Ownership
    const [admRows] = await pool.query(
      `SELECT pa.*,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              p.phone AS patient_phone,
              p.blood_group AS patient_blood_group,
              CONCAT(doc_u.first_name, ' ', doc_u.last_name) AS admitting_doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              b.bed_number
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users doc_u ON dp.user_id = doc_u.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       WHERE pa.id = ?`,
      [admissionId]
    );

    if (admRows.length === 0 || admRows[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }

    const admission = admRows[0];

    // 2. Fetch Daily Rounds in Chronological Order (or reverse-chronological by default)
    const [rounds] = await pool.query(
      `SELECT ddr.id,
              ddr.hospital_id,
              ddr.admission_id,
              ddr.patient_id,
              ddr.doctor_id,
              ddr.round_type,
              ddr.round_date_time,
              ddr.blood_pressure,
              ddr.temperature_f,
              ddr.spo2_percentage,
              ddr.heart_rate,
              ddr.patient_condition,
              ddr.clinical_description,
              ddr.treatment_plan,
              ddr.vitals_summary,
              ddr.notes,
              ddr.created_at,
              ddr.updated_at,
              CONCAT(u.first_name, ' ', u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization
       FROM doctor_daily_rounds ddr
       JOIN doctor_profiles dp ON ddr.doctor_id = dp.id
       JOIN users u ON dp.user_id = u.id
       WHERE ddr.admission_id = ?
       ORDER BY ddr.round_date_time DESC, ddr.id DESC`,
      [admissionId]
    );

    // 3. For each round, attach associated prescriptions & medicine items
    for (const round of rounds) {
      const [prescriptions] = await pool.query(
        `SELECT rx.id,
                rx.hospital_id,
                rx.patient_id,
                rx.doctor_id,
                rx.admission_id,
                rx.daily_round_id,
                rx.prescription_type,
                rx.diagnosis,
                rx.clinical_notes,
                rx.prescription_date,
                rx.status,
                rx.created_at
         FROM prescriptions rx
         WHERE rx.daily_round_id = ?`,
        [round.id]
      );

      if (prescriptions.length > 0) {
        for (const rx of prescriptions) {
          const [items] = await pool.query(
            `SELECT pi.id,
                    pi.prescription_id,
                    pi.medicine_id,
                    pi.dosage,
                    pi.frequency,
                    pi.duration_days,
                    pi.total_quantity,
                    pi.meal_timing,
                    pi.instructions,
                    m.brand_name,
                    m.generic_name,
                    m.strength,
                    m.dosage_form,
                    hmc.category_name
             FROM prescription_items pi
             JOIN medicines m ON pi.medicine_id = m.id
             JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
             WHERE pi.prescription_id = ?
             ORDER BY pi.id ASC`,
            [rx.id]
          );
          rx.items = items;
        }
        round.prescriptions = prescriptions;
      } else {
        round.prescriptions = [];
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        admission,
        rounds,
        totalRounds: rounds.length,
      },
    });
  } catch (error) {
    console.error('[Get Admission Rounds Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve daily consultation rounds' });
  }
}

// ============================================================================
// 3. GET SINGLE DAILY ROUND BY ID
// ============================================================================

/**
 * GET /api/ipd-rounds/:id
 */
export async function getRoundById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const { hospitalId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const [roundRows] = await pool.query(
      `SELECT ddr.*,
              CONCAT(doc_u.first_name, ' ', doc_u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              pa.admission_number,
              pa.admission_date,
              pa.status AS admission_status,
              pa.provisional_diagnosis,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              p.phone AS patient_phone,
              p.blood_group AS patient_blood_group,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              b.bed_number
       FROM doctor_daily_rounds ddr
       JOIN patient_admissions pa ON ddr.admission_id = pa.id
       JOIN patients p ON ddr.patient_id = p.id
       JOIN doctor_profiles dp ON ddr.doctor_id = dp.id
       JOIN users doc_u ON dp.user_id = doc_u.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       WHERE ddr.id = ?`,
      [id]
    );

    if (roundRows.length === 0 || roundRows[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Daily round not found in your hospital' });
    }

    const round = roundRows[0];

    // Fetch linked prescriptions
    const [prescriptions] = await pool.query(
      `SELECT rx.*
       FROM prescriptions rx
       WHERE rx.daily_round_id = ?`,
      [id]
    );

    for (const rx of prescriptions) {
      const [items] = await pool.query(
        `SELECT pi.*,
                m.brand_name,
                m.generic_name,
                m.strength,
                m.dosage_form,
                hmc.category_name
         FROM prescription_items pi
         JOIN medicines m ON pi.medicine_id = m.id
         JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
         WHERE pi.prescription_id = ?
         ORDER BY pi.id ASC`,
        [rx.id]
      );
      rx.items = items;
    }

    round.prescriptions = prescriptions;

    return res.status(200).json({ success: true, data: round });
  } catch (error) {
    console.error('[Get Round By ID Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve daily round details' });
  }
}

// ============================================================================
// 4. GET PRESCRIBABLE MEDICINES FOR INPATIENT ROUNDS
// ============================================================================

/**
 * GET /api/ipd-rounds/prescribable-medicines
 */
export async function getPrescribableMedicines(req, res) {
  try {
    const pool = getDbPool();
    const { hospitalId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { search = '' } = req.query;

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
      ORDER BY m.brand_name ASC
      LIMIT 100
    `;

    const [rows] = await pool.query(query, params);

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('[Get Prescribable Medicines Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve prescribable medicines' });
  }
}

// ============================================================================
// 5. CREATE IPD DAILY CONSULTATION / ROUND (DOCTOR ONLY)
// ============================================================================

/**
 * POST /api/ipd-rounds
 * Body:
 * {
 *   admissionId: 10,
 *   roundType: "MORNING_ROUND" | "EVENING_VISIT" | "EMERGENCY_REVIEW" | "SPECIALIST_REVIEW" | "OTHER",
 *   visitDateTime: "2026-11-17T10:00:00.000Z",
 *   bloodPressure: "120/80",
 *   temperatureF: 98.6,
 *   spo2Percentage: 98,
 *   heartRate: 72,
 *   patientCondition: "Stable" | "Critical" | "Improving" | "Ready for Discharge",
 *   clinicalDescription: "Patient stable, afebrile, chest clear.",
 *   treatmentPlan: "Continue IV fluids and observe for 24 hours.",
 *   notes: "Patient tolerated oral diet well.",
 *   prescriptions: [
 *     {
 *       medicineId: 1,
 *       dosage: "500mg",
 *       frequency: "BD",
 *       durationDays: 5,
 *       mealTiming: "AFTER_MEAL",
 *       instructions: "Take with water"
 *     }
 *   ]
 * }
 */
export async function createRound(req, res) {
  let conn = null;
  try {
    const pool = getDbPool();
    const { hospitalId, doctorProfileId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role check: Only Doctor or Hospital Admin can create daily rounds
    if (!['DOCTOR', 'HOSPITAL_ADMIN'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only registered Doctors and Hospital Administrators can record IPD daily consultation rounds',
      });
    }

    let resolvedDoctorId = doctorProfileId;
    if (!resolvedDoctorId && req.user.role === 'HOSPITAL_ADMIN' && req.body.doctorId) {
      resolvedDoctorId = parseInt(req.body.doctorId, 10);
    }

    if (!resolvedDoctorId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_DOCTOR',
        message: 'Valid doctor context is required to record patient consultation rounds',
      });
    }

    // Validate Doctor belongs to this hospital
    const [docCheck] = await pool.query(
      'SELECT id, hospital_id FROM doctor_profiles WHERE id = ?',
      [resolvedDoctorId]
    );
    if (docCheck.length === 0 || docCheck[0].hospital_id !== hospitalId) {
      return res.status(404).json({
        success: false,
        code: 'DOCTOR_NOT_FOUND',
        message: 'Doctor not found in your hospital',
      });
    }

    const {
      admissionId,
      roundType = 'MORNING_ROUND',
      visitDateTime,
      bloodPressure,
      temperatureF,
      spo2Percentage,
      heartRate,
      patientCondition = 'Stable',
      clinicalDescription,
      treatmentPlan,
      notes,
      prescriptions = [],
    } = req.body;

    // 1. Validate Admission ID
    if (!admissionId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_ADMISSION_ID',
        message: 'Admission ID is required to record an inpatient round',
      });
    }

    // 2. Validate Admission exists and is active in this hospital
    const [admRows] = await pool.query(
      'SELECT * FROM patient_admissions WHERE id = ? AND hospital_id = ?',
      [admissionId, hospitalId]
    );

    if (admRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'ADMISSION_NOT_FOUND',
        message: 'Inpatient admission not found in your hospital',
      });
    }

    const admission = admRows[0];

    if (admission.status !== 'ADMITTED') {
      return res.status(400).json({
        success: false,
        code: 'ADMISSION_NOT_ACTIVE',
        message: `Cannot record clinical rounds for a patient with status ${admission.status}. Patient must be actively ADMITTED.`,
      });
    }

    // 3. Validate Round Type
    const normalizedRoundType = normalizeRoundType(roundType);
    if (!normalizedRoundType) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_ROUND_TYPE',
        message: 'Round type must be one of: Morning Round, Evening Visit, Emergency Review, Specialist Review, Other',
      });
    }

    // 4. Validate Patient Condition
    const validConditions = ['Stable', 'Critical', 'Improving', 'Ready for Discharge'];
    if (!validConditions.includes(patientCondition)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PATIENT_CONDITION',
        message: `Patient condition must be one of: ${validConditions.join(', ')}`,
      });
    }

    // 5. Mandatory Clinical Fields Validation
    if (!bloodPressure || typeof bloodPressure !== 'string' || !bloodPressure.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_BLOOD_PRESSURE',
        message: 'Blood Pressure (BP) is required for daily consultation (e.g. 120/80)',
      });
    }

    const bpTrimmed = bloodPressure.trim();
    if (!/^\d{2,3}\/\d{2,3}$/.test(bpTrimmed)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_BLOOD_PRESSURE',
        message: 'Blood Pressure must be in systolic/diastolic format (e.g. 120/80)',
      });
    }

    const { systolic, diastolic } = parseBloodPressure(bpTrimmed);
    if (systolic < 40 || systolic > 280 || diastolic < 30 || diastolic > 180) {
      return res.status(400).json({
        success: false,
        code: 'OUT_OF_RANGE_BP',
        message: 'Blood pressure values out of plausible clinical range (systolic 40-280, diastolic 30-180)',
      });
    }

    // Temperature validation
    const parsedTemp = parseFloat(temperatureF);
    if (isNaN(parsedTemp) || parsedTemp < 70.0 || parsedTemp > 115.0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_TEMPERATURE',
        message: 'Temperature (°F) must be a numeric value between 70.0°F and 115.0°F',
      });
    }

    // SpO2 validation
    const parsedSpo2 = parseInt(spo2Percentage, 10);
    if (isNaN(parsedSpo2) || parsedSpo2 < 50 || parsedSpo2 > 100) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_SPO2',
        message: 'SpO2 oxygen saturation must be an integer percentage between 50% and 100%',
      });
    }

    // Heart Rate validation
    const parsedHeartRate = parseInt(heartRate, 10);
    if (isNaN(parsedHeartRate) || parsedHeartRate < 20 || parsedHeartRate > 300) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_HEART_RATE',
        message: 'Heart rate must be an integer between 20 bpm and 300 bpm',
      });
    }

    // Clinical Description validation
    if (!clinicalDescription || !clinicalDescription.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_CLINICAL_DESCRIPTION',
        message: 'Clinical description is mandatory for patient rounds',
      });
    }

    const parsedVisitDateTime = visitDateTime ? new Date(visitDateTime) : new Date();
    if (isNaN(parsedVisitDateTime.getTime())) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_VISIT_DATE_TIME',
        message: 'Visit date/time is invalid',
      });
    }

    // 6. Inpatient Prescription Validation (if medicines provided)
    if (Array.isArray(prescriptions) && prescriptions.length > 0) {
      for (let i = 0; i < prescriptions.length; i++) {
        const item = prescriptions[i];
        if (!item.medicineId) {
          return res.status(400).json({
            success: false,
            code: 'MISSING_MEDICINE_ID',
            message: `Prescription item #${i + 1} is missing medicineId`,
          });
        }

        // Validate medicine existence, active status, category, expiry, and stock
        const [medRows] = await pool.query(
          `SELECT m.id, m.hospital_id, m.is_active, m.brand_name,
                  hmc.is_active AS category_active,
                  COALESCE(SUM(mi.quantity_in_stock), 0) AS total_stock,
                  MIN(mi.expiry_date) AS earliest_expiry
           FROM medicines m
           JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
           LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id AND mi.expiry_date > CURDATE() AND mi.quantity_in_stock > 0
           WHERE m.id = ?
           GROUP BY m.id, m.hospital_id, m.is_active, m.brand_name, hmc.is_active`,
          [item.medicineId]
        );

        if (medRows.length === 0 || medRows[0].hospital_id !== hospitalId) {
          return res.status(400).json({
            success: false,
            code: 'MEDICINE_NOT_FOUND',
            message: `Medicine #${item.medicineId} not found in your hospital`,
          });
        }

        const med = medRows[0];

        if (med.is_active !== 1) {
          return res.status(400).json({
            success: false,
            code: 'INACTIVE_MEDICINE',
            message: `Medicine "${med.brand_name}" is currently inactive and cannot be prescribed`,
          });
        }

        if (med.category_active !== 1) {
          return res.status(400).json({
            success: false,
            code: 'INACTIVE_CATEGORY',
            message: `Medicine "${med.brand_name}" belongs to an inactive category`,
          });
        }

        if (!med.total_stock || med.total_stock <= 0) {
          return res.status(400).json({
            success: false,
            code: 'OUT_OF_STOCK',
            message: `Medicine "${med.brand_name}" is currently out of stock or all batches are expired`,
          });
        }

        if (!item.frequency || !String(item.frequency).trim()) {
          return res.status(400).json({
            success: false,
            code: 'MISSING_FREQUENCY',
            message: `Prescription item #${i + 1} (${med.brand_name}) requires frequency (e.g. BD, TID, OD)`,
          });
        }

        const duration = parseInt(item.durationDays, 10);
        if (isNaN(duration) || duration < 1) {
          return res.status(400).json({
            success: false,
            code: 'INVALID_DURATION',
            message: `Prescription item #${i + 1} (${med.brand_name}) duration must be at least 1 day`,
          });
        }
      }
    }

    // 7. Atomic Database Transaction
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const vitalsSummary = `BP: ${bpTrimmed}, Temp: ${parsedTemp}°F, SpO2: ${parsedSpo2}%, HR: ${parsedHeartRate} bpm`;

    // 7.1 Insert into doctor_daily_rounds
    const [roundResult] = await conn.query(
      `INSERT INTO doctor_daily_rounds (
        hospital_id, admission_id, patient_id, doctor_id,
        round_type, round_date_time, blood_pressure, temperature_f,
        spo2_percentage, heart_rate, patient_condition,
        clinical_description, clinical_observations, treatment_plan,
        vitals_summary, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        hospitalId,
        admissionId,
        admission.patient_id,
        resolvedDoctorId,
        normalizedRoundType,
        parsedVisitDateTime,
        bpTrimmed,
        parsedTemp,
        parsedSpo2,
        parsedHeartRate,
        patientCondition,
        clinicalDescription.trim(),
        clinicalDescription.trim(), // keep observations aligned
        treatmentPlan ? treatmentPlan.trim() : null,
        vitalsSummary,
        notes ? notes.trim() : null,
      ]
    );

    const newRoundId = roundResult.insertId;

    // 7.2 Insert into patient_vitals for longitudinal charting
    await conn.query(
      `INSERT INTO patient_vitals (
        hospital_id, patient_id, recorded_by_user_id,
        blood_pressure_systolic, blood_pressure_diastolic,
        pulse_rate, temperature_f, spo2_percentage, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        admission.patient_id,
        req.user.id,
        systolic,
        diastolic,
        parsedHeartRate,
        parsedTemp,
        parsedSpo2,
        parsedVisitDateTime,
      ]
    );

    // 7.3 Insert Inpatient Prescription & Items (if provided)
    let createdPrescriptionId = null;
    if (Array.isArray(prescriptions) && prescriptions.length > 0) {
      const [rxResult] = await conn.query(
        `INSERT INTO prescriptions (
          hospital_id, patient_id, doctor_id, admission_id,
          daily_round_id, prescription_type, diagnosis,
          clinical_notes, prescription_date, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'IPD', ?, ?, CURDATE(), 'ACTIVE', NOW(), NOW())`,
        [
          hospitalId,
          admission.patient_id,
          resolvedDoctorId,
          admissionId,
          newRoundId,
          admission.provisional_diagnosis || 'Inpatient Consultation',
          clinicalDescription.trim(),
        ]
      );

      createdPrescriptionId = rxResult.insertId;

      for (const item of prescriptions) {
        const duration = parseInt(item.durationDays, 10) || 5;
        const dailyDoses = estimateDailyDoses(item.frequency);
        const calcQuantity = duration * dailyDoses;
        const totalQty = parseInt(item.totalQuantity, 10) > 0 ? parseInt(item.totalQuantity, 10) : calcQuantity;
        const mealTiming = normalizeMealTiming(item.mealTiming);

        await conn.query(
          `INSERT INTO prescription_items (
            prescription_id, medicine_id, dosage, frequency,
            duration_days, total_quantity, meal_timing, instructions, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            createdPrescriptionId,
            item.medicineId,
            item.dosage ? String(item.dosage).trim() : '1 unit',
            String(item.frequency).trim(),
            duration,
            totalQty,
            mealTiming,
            item.instructions ? String(item.instructions).trim() : null,
          ]
        );
      }
      // Note: NO pharmacy bill created! NO stock deducted!
    }

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'CREATE_IPD_ROUND',
      description: `Recorded ${normalizedRoundType} for Admission #${admission.admission_number} (${patientCondition})`,
    });

    // 8. Fetch complete created round record
    const [createdRound] = await pool.query(
      `SELECT ddr.*,
              CONCAT(doc_u.first_name, ' ', doc_u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization
       FROM doctor_daily_rounds ddr
       JOIN doctor_profiles dp ON ddr.doctor_id = dp.id
       JOIN users doc_u ON dp.user_id = doc_u.id
       WHERE ddr.id = ?`,
      [newRoundId]
    );

    const roundData = createdRound[0];

    if (createdPrescriptionId) {
      const [items] = await pool.query(
        `SELECT pi.*, m.brand_name, m.generic_name, m.strength, m.dosage_form
         FROM prescription_items pi
         JOIN medicines m ON pi.medicine_id = m.id
         WHERE pi.prescription_id = ?`,
        [createdPrescriptionId]
      );
      roundData.prescriptions = [
        {
          id: createdPrescriptionId,
          prescription_type: 'IPD',
          admission_id: admissionId,
          daily_round_id: newRoundId,
          status: 'ACTIVE',
          items,
        },
      ];
    } else {
      roundData.prescriptions = [];
    }

    return res.status(201).json({
      success: true,
      message: 'Daily consultation round recorded successfully',
      data: roundData,
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create IPD Round Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to record daily consultation round' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 6. UPDATE IPD DAILY CONSULTATION / ROUND
// ============================================================================

/**
 * PUT /api/ipd-rounds/:id
 * Body: { clinicalDescription, treatmentPlan, notes, patientCondition }
 */
export async function updateRound(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const { hospitalId, doctorProfileId } = await resolveDoctorAndHospitalContext(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const [roundRows] = await pool.query(
      'SELECT * FROM doctor_daily_rounds WHERE id = ?',
      [id]
    );

    if (roundRows.length === 0 || roundRows[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Daily round not found in your hospital' });
    }

    const existingRound = roundRows[0];

    // Authorization: only the doctor who recorded the round or Hospital Admin can update
    if (req.user.role === 'DOCTOR' && existingRound.doctor_id !== doctorProfileId) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only the doctor who recorded this round or hospital administrator can edit it',
      });
    }

    const { clinicalDescription, treatmentPlan, notes, patientCondition } = req.body;

    const updatedCondition = patientCondition || existingRound.patient_condition;
    if (patientCondition) {
      const validConditions = ['Stable', 'Critical', 'Improving', 'Ready for Discharge'];
      if (!validConditions.includes(patientCondition)) {
        return res.status(400).json({ success: false, message: `Invalid patient condition: ${patientCondition}` });
      }
    }

    const updatedDesc = clinicalDescription !== undefined ? clinicalDescription.trim() : existingRound.clinical_description;
    if (!updatedDesc) {
      return res.status(400).json({ success: false, message: 'Clinical description cannot be empty' });
    }

    const updatedPlan = treatmentPlan !== undefined ? (treatmentPlan ? treatmentPlan.trim() : null) : existingRound.treatment_plan;
    const updatedNotes = notes !== undefined ? (notes ? notes.trim() : null) : existingRound.notes;

    await pool.query(
      `UPDATE doctor_daily_rounds
       SET clinical_description = ?,
           clinical_observations = ?,
           treatment_plan = ?,
           notes = ?,
           patient_condition = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [updatedDesc, updatedDesc, updatedPlan, updatedNotes, updatedCondition, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'UPDATE_IPD_ROUND',
      description: `Updated IPD Round #${id} details`,
    });

    const [updatedRow] = await pool.query(
      `SELECT ddr.*,
              CONCAT(u.first_name, ' ', u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization
       FROM doctor_daily_rounds ddr
       JOIN doctor_profiles dp ON ddr.doctor_id = dp.id
       JOIN users u ON dp.user_id = u.id
       WHERE ddr.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Daily round updated successfully',
      data: updatedRow[0],
    });
  } catch (error) {
    console.error('[Update IPD Round Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update daily round' });
  }
}
