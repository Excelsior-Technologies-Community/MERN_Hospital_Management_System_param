import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';

/**
 * Generate a sequential, unique admission number per hospital.
 * Format: [HOSP_CODE]-IPD-[YEAR]-[SEQ] (e.g. HOSP01-IPD-2026-00001)
 */
async function generateAdmissionNumber(conn, hospitalId) {
  const [hospRows] = await conn.query('SELECT code FROM hospitals WHERE id = ?', [hospitalId]);
  const hospCode = hospRows.length > 0 && hospRows[0].code ? hospRows[0].code : 'HOSP';
  const year = new Date().getFullYear();
  const prefix = `${hospCode}-IPD-${year}-`;

  const [countRows] = await conn.query(
    'SELECT COUNT(*) AS total FROM patient_admissions WHERE hospital_id = ? AND admission_number LIKE ?',
    [hospitalId, `${prefix}%`]
  );

  let seq = (countRows[0]?.total || 0) + 1;
  let candidate = `${prefix}${String(seq).padStart(5, '0')}`;

  let [existing] = await conn.query(
    'SELECT id FROM patient_admissions WHERE hospital_id = ? AND admission_number = ?',
    [hospitalId, candidate]
  );
  while (existing.length > 0) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(5, '0')}`;
    [existing] = await conn.query(
      'SELECT id FROM patient_admissions WHERE hospital_id = ? AND admission_number = ?',
      [hospitalId, candidate]
    );
  }

  return candidate;
}

/**
 * Helper to resolve hospital context from user session
 */
async function resolveHospitalId(pool, user) {
  if (user.hospitalId) return user.hospitalId;

  if (user.role === 'DOCTOR') {
    const [dp] = await pool.query('SELECT hospital_id, id FROM doctor_profiles WHERE user_id = ?', [user.id]);
    if (dp.length > 0) return dp[0].hospital_id;
  } else if (user.role === 'STAFF') {
    const [sp] = await pool.query('SELECT hospital_id FROM hospital_staff_profiles WHERE user_id = ?', [user.id]);
    if (sp.length > 0) return sp[0].hospital_id;
  } else if (user.role === 'PATIENT') {
    const [p] = await pool.query('SELECT hospital_id FROM patients WHERE user_id = ?', [user.id]);
    if (p.length > 0) return p[0].hospital_id;
  }
  return null;
}

/**
 * Helper to check if staff member has admission authority
 */
async function checkStaffAdmissionAuthority(pool, userId) {
  const [rows] = await pool.query(
    `SELECT sp.staff_type, gd.code AS designation_code
     FROM hospital_staff_profiles sp
     LEFT JOIN hospital_designations hd ON sp.designation_id = hd.id
     LEFT JOIN global_designations gd ON hd.global_designation_id = gd.id
     WHERE sp.user_id = ?`,
    [userId]
  );
  if (rows.length === 0) return false;
  const staff = rows[0];

  // Disallow Pharmacists and Lab Technicians from managing admissions
  if (['PHARMACIST', 'LAB_TECHNICIAN'].includes(staff.staff_type)) {
    return false;
  }
  if (['CHIEF_PHARMACIST', 'DISPENSING_PHARMACIST', 'SR_LAB_TECH', 'LAB_TECHNICIAN'].includes(staff.designation_code)) {
    return false;
  }
  return true;
}

// ============================================================================
// 1. CREATE IPD ADMISSION
// ============================================================================

/**
 * POST /api/admissions
 * Creates an inpatient admission record with optional bed assignment and appointment link.
 */
export async function createAdmission(req, res) {
  let conn = null;
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role-specific authorization checks
    if (req.user.role === 'STAFF') {
      const isAuthorized = await checkStaffAdmissionAuthority(pool, req.user.id);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED_STAFF_ROLE',
          message: 'Your staff designation does not have permission to create or manage inpatient admissions',
        });
      }
    }

    const {
      patientId,
      admittingDoctorId,
      hospitalDepartmentId,
      appointmentId,
      consultationId,
      admissionType = 'PLANNED',
      admissionReason,
      provisionalDiagnosis,
      admissionDate,
      wardId,
      bedId,
      notes,
    } = req.body;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_PATIENT',
        message: 'Patient ID is required for admission',
      });
    }

    if (!provisionalDiagnosis || !provisionalDiagnosis.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_DIAGNOSIS',
        message: 'Provisional diagnosis / clinical description is required for admission',
      });
    }

    const validAdmissionTypes = ['EMERGENCY', 'PLANNED'];
    if (!validAdmissionTypes.includes(admissionType)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_ADMISSION_TYPE',
        message: `Admission type must be one of: ${validAdmissionTypes.join(', ')}`,
      });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Verify Patient exists and belongs to this hospital
    const [patientRows] = await conn.query(
      'SELECT id, hospital_id, uhid, first_name, last_name FROM patients WHERE id = ?',
      [patientId]
    );
    if (patientRows.length === 0 || patientRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        code: 'PATIENT_NOT_FOUND',
        message: 'Patient not found in your hospital',
      });
    }
    const patient = patientRows[0];

    // 2. Prevent duplicate active admissions for the same patient in this hospital
    const [activeAdmissions] = await conn.query(
      'SELECT id, admission_number, admission_date FROM patient_admissions WHERE hospital_id = ? AND patient_id = ? AND status = "ADMITTED"',
      [hospitalId, patientId]
    );
    if (activeAdmissions.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: 'ACTIVE_ADMISSION_EXISTS',
        message: `Patient is already actively admitted under Admission #${activeAdmissions[0].admission_number}`,
        data: {
          existingAdmissionId: activeAdmissions[0].id,
          admissionNumber: activeAdmissions[0].admission_number,
        },
      });
    }

    // 3. Resolve Admitting Doctor
    let resolvedDoctorId = admittingDoctorId;
    if (req.user.role === 'DOCTOR') {
      const [docProfile] = await conn.query(
        'SELECT id, hospital_id, hospital_department_id FROM doctor_profiles WHERE user_id = ?',
        [req.user.id]
      );
      if (docProfile.length === 0 || docProfile[0].hospital_id !== hospitalId) {
        await conn.rollback();
        return res.status(403).json({ success: false, message: 'Doctor profile not found in this hospital' });
      }
      resolvedDoctorId = docProfile[0].id;
    }

    if (!resolvedDoctorId) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'MISSING_DOCTOR',
        message: 'Admitting doctor is required for admission',
      });
    }

    const [doctorRows] = await conn.query(
      'SELECT id, hospital_id, hospital_department_id FROM doctor_profiles WHERE id = ?',
      [resolvedDoctorId]
    );
    if (doctorRows.length === 0 || doctorRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        code: 'DOCTOR_NOT_FOUND',
        message: 'Admitting doctor not found in your hospital',
      });
    }
    const doctor = doctorRows[0];

    // 4. Resolve Department
    let resolvedDeptId = hospitalDepartmentId || doctor.hospital_department_id;
    if (!resolvedDeptId) {
      // Fallback to IPD or first active hospital department
      const [ipdDept] = await conn.query(
        `SELECT hd.id FROM hospital_departments hd
         JOIN global_departments gd ON hd.global_department_id = gd.id
         WHERE hd.hospital_id = ? AND gd.code = 'IPD' AND hd.is_active = 1 LIMIT 1`,
        [hospitalId]
      );
      if (ipdDept.length > 0) {
        resolvedDeptId = ipdDept[0].id;
      } else {
        const [anyDept] = await conn.query(
          'SELECT id FROM hospital_departments WHERE hospital_id = ? AND is_active = 1 LIMIT 1',
          [hospitalId]
        );
        resolvedDeptId = anyDept.length > 0 ? anyDept[0].id : null;
      }
    }

    if (!resolvedDeptId) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'MISSING_DEPARTMENT',
        message: 'Hospital department is required for admission',
      });
    }

    // 5. OPD Appointment Integration (if appointmentId provided)
    let appointment = null;
    if (appointmentId) {
      const [appRows] = await conn.query(
        'SELECT * FROM appointments WHERE id = ?',
        [appointmentId]
      );
      if (appRows.length === 0 || appRows[0].hospital_id !== hospitalId) {
        await conn.rollback();
        return res.status(404).json({
          success: false,
          code: 'APPOINTMENT_NOT_FOUND',
          message: 'Linked appointment not found in your hospital',
        });
      }
      appointment = appRows[0];

      // Validate patient matching
      if (appointment.patient_id !== parseInt(patientId, 10)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'PATIENT_MISMATCH',
          message: 'Appointment patient does not match admission patient',
        });
      }

      // Check if already admitted
      if (appointment.status === 'ADMITTED') {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          code: 'APPOINTMENT_ALREADY_ADMITTED',
          message: `Appointment #${appointmentId} has already been admitted`,
        });
      }

      if (['CANCELLED', 'REJECTED'].includes(appointment.status)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INVALID_APPOINTMENT_STATUS',
          message: `Cannot admit from a ${appointment.status.toLowerCase()} appointment`,
        });
      }
    }

    // 6. Ward and Bed Assignment Validation (if provided)
    let resolvedWardId = wardId ? parseInt(wardId, 10) : null;
    let resolvedBedId = bedId ? parseInt(bedId, 10) : null;

    if (resolvedBedId) {
      const [bedRows] = await conn.query(
        'SELECT * FROM beds WHERE id = ? AND hospital_id = ?',
        [resolvedBedId, hospitalId]
      );
      if (bedRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({
          success: false,
          code: 'BED_NOT_FOUND',
          message: 'Selected bed not found in your hospital',
        });
      }
      const bed = bedRows[0];

      if (bed.status !== 'AVAILABLE') {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'BED_NOT_AVAILABLE',
          message: `Selected Bed #${bed.bed_number} is currently ${bed.status} and cannot be assigned`,
        });
      }

      resolvedWardId = bed.ward_id;
    }

    // 7. Generate Unique Admission Number
    const admissionNumber = await generateAdmissionNumber(conn, hospitalId);
    const parsedAdmissionDate = admissionDate ? new Date(admissionDate) : new Date();

    // 8. Insert Patient Admission Record
    const [insertResult] = await conn.query(
      `INSERT INTO patient_admissions
       (hospital_id, patient_id, admitting_doctor_id, hospital_department_id,
        appointment_id, consultation_id, admission_number, admission_date,
        admission_type, admission_reason, current_ward_id, current_bed_id,
        provisional_diagnosis, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ADMITTED', ?, NOW(), NOW())`,
      [
        hospitalId,
        patientId,
        resolvedDoctorId,
        resolvedDeptId,
        appointmentId || null,
        consultationId || null,
        admissionNumber,
        parsedAdmissionDate,
        admissionType,
        admissionReason ? admissionReason.trim() : (provisionalDiagnosis ? provisionalDiagnosis.trim() : null),
        resolvedWardId,
        resolvedBedId,
        provisionalDiagnosis.trim(),
        req.user.id,
      ]
    );

    const admissionId = insertResult.insertId;

    // 9. Assign Bed (if bed was selected)
    if (resolvedBedId) {
      await conn.query(
        'UPDATE beds SET status = "OCCUPIED", updated_at = NOW() WHERE id = ?',
        [resolvedBedId]
      );

      await conn.query(
        `INSERT INTO bed_assignments
         (hospital_id, bed_id, patient_id, admission_id, assigned_from, is_active, notes, assigned_by)
         VALUES (?, ?, ?, ?, ?, TRUE, ?, ?)`,
        [
          hospitalId,
          resolvedBedId,
          patientId,
          admissionId,
          parsedAdmissionDate,
          notes || 'Initial admission bed allocation',
          req.user.id,
        ]
      );
    }

    // 10. Update Appointment Status to ADMITTED (only after successful admission creation!)
    if (appointmentId) {
      await conn.query(
        'UPDATE appointments SET status = "ADMITTED", updated_at = NOW() WHERE id = ?',
        [appointmentId]
      );
    }

    await conn.commit();

    // Log Activity
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'CREATE_IPD_ADMISSION',
      entityType: 'ADMISSION',
      entityId: admissionId,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Fetch newly created record with joins
    const [newAdmissionRows] = await pool.query(
      `SELECT pa.*,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.phone AS patient_phone,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              hw.name AS ward_name,
              b.bed_number
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       WHERE pa.id = ?`,
      [admissionId]
    );

    return res.status(201).json({
      success: true,
      message: `Patient ${patient.first_name} ${patient.last_name} admitted successfully with Admission #${admissionNumber}`,
      data: newAdmissionRows[0],
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create Admission Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create IPD admission',
      error: error.message,
    });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 2. RETRIEVE ADMISSIONS LIST
// ============================================================================

/**
 * GET /api/admissions
 * Retrieves inpatient admissions list for the hospital with filtering, search, and pagination.
 */
export async function getAdmissions(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      status = 'ALL',
      search,
      startDate,
      endDate,
      doctorId,
      departmentId,
      wardId,
      myPatientsOnly,
      page = 1,
      limit = 50,
    } = req.query;

    let whereConditions = ['pa.hospital_id = ?'];
    let params = [hospitalId];

    if (status && status !== 'ALL') {
      whereConditions.push('pa.status = ?');
      params.push(status);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push(
        '(pa.admission_number LIKE ? OR p.uhid LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ? OR CONCAT(u_doc.first_name, " ", u_doc.last_name) LIKE ?)'
      );
      params.push(term, term, term, term, term, term);
    }

    if (startDate) {
      whereConditions.push('DATE(pa.admission_date) >= ?');
      params.push(startDate);
    }

    if (endDate) {
      whereConditions.push('DATE(pa.admission_date) <= ?');
      params.push(endDate);
    }

    if (doctorId && doctorId !== 'ALL') {
      whereConditions.push('pa.admitting_doctor_id = ?');
      params.push(doctorId);
    }

    if (departmentId && departmentId !== 'ALL') {
      whereConditions.push('pa.hospital_department_id = ?');
      params.push(departmentId);
    }

    if (wardId && wardId !== 'ALL') {
      whereConditions.push('pa.current_ward_id = ?');
      params.push(wardId);
    }

    // Doctor "My Patients Only" filter
    if (req.user.role === 'DOCTOR' && (myPatientsOnly === 'true' || myPatientsOnly === true)) {
      const [docProfile] = await pool.query(
        'SELECT id FROM doctor_profiles WHERE user_id = ? AND hospital_id = ?',
        [req.user.id, hospitalId]
      );
      if (docProfile.length > 0) {
        whereConditions.push('pa.admitting_doctor_id = ?');
        params.push(docProfile[0].id);
      }
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Count total records
    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT pa.id) AS total
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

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
              pa.current_ward_id,
              pa.current_bed_id,
              pa.provisional_diagnosis,
              pa.status,
              pa.discharge_date,
              pa.discharge_summary,
              pa.created_at,
              pa.updated_at,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.phone AS patient_phone,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              hw.name AS ward_name,
              hw.ward_type,
              b.bed_number,
              b.daily_charge AS bed_daily_charge,
              app.token_number AS appointment_token,
              app.appointment_date
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       LEFT JOIN appointments app ON pa.appointment_id = app.id
       ${whereClause}
       ORDER BY pa.admission_date DESC, pa.id DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        admissions: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Admissions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve admissions list' });
  }
}

// ============================================================================
// 3. RETRIEVE ADMISSION DETAILS BY ID
// ============================================================================

/**
 * GET /api/admissions/:id
 * Retrieves full details for a single admission.
 */
export async function getAdmissionById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [rows] = await pool.query(
      `SELECT pa.*,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              p.phone AS patient_phone,
              p.gender AS patient_gender,
              p.date_of_birth AS patient_dob,
              p.blood_group AS patient_blood_group,
              p.address AS patient_address,
              p.user_id AS patient_user_id,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              dp.medical_license_number AS doctor_license,
              gd.name AS department_name,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number AS ward_floor,
              b.bed_number,
              b.daily_charge AS bed_daily_charge,
              app.token_number AS appointment_token,
              app.appointment_date,
              app.appointment_time,
              CONCAT(u_disch.first_name, ' ', u_disch.last_name) AS discharge_doctor_name,
              CONCAT(u_cr.first_name, ' ', u_cr.last_name) AS created_by_name
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       LEFT JOIN appointments app ON pa.appointment_id = app.id
       LEFT JOIN doctor_profiles dp_disch ON pa.discharge_doctor_id = dp_disch.id
       LEFT JOIN users u_disch ON dp_disch.user_id = u_disch.id
       LEFT JOIN users u_cr ON pa.created_by = u_cr.id
       WHERE pa.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Admission not found' });
    }

    const admission = rows[0];

    // Patient Privacy Check
    if (req.user.role === 'PATIENT' && admission.patient_user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied to other patients admissions' });
    }

    // Tenant Check
    if (hospitalId && admission.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }

    // Fetch Bed Assignment History
    const [bedHistory] = await pool.query(
      `SELECT ba.*,
              b.bed_number,
              b.daily_charge,
              hw.name AS ward_name,
              hw.ward_type,
              CONCAT(u.first_name, ' ', u.last_name) AS assigned_by_name
       FROM bed_assignments ba
       JOIN beds b ON ba.bed_id = b.id
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN users u ON ba.assigned_by = u.id
       WHERE ba.admission_id = ?
       ORDER BY ba.assigned_from ASC`,
      [id]
    );
    admission.bed_history = bedHistory;

    // Fetch Daily Rounds History
    const [roundsHistory] = await pool.query(
      `SELECT ddr.*,
              CONCAT(u.first_name, ' ', u.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization
       FROM doctor_daily_rounds ddr
       JOIN doctor_profiles dp ON ddr.doctor_id = dp.id
       JOIN users u ON dp.user_id = u.id
       WHERE ddr.admission_id = ?
       ORDER BY ddr.round_date_time DESC`,
      [id]
    );

    if (roundsHistory.length > 0) {
      const roundIds = roundsHistory.map((r) => r.id);
      const [rxRows] = await pool.query(
        `SELECT pi.*, m.name AS medicine_name, m.code AS medicine_code, m.dosage_form, p.daily_round_id
         FROM prescriptions p
         JOIN prescription_items pi ON p.id = pi.prescription_id
         JOIN medicines m ON pi.medicine_id = m.id
         WHERE p.daily_round_id IN (?)`,
        [roundIds]
      );

      const rxByRound = {};
      rxRows.forEach((item) => {
        if (!rxByRound[item.daily_round_id]) rxByRound[item.daily_round_id] = [];
        rxByRound[item.daily_round_id].push(item);
      });

      roundsHistory.forEach((r) => {
        r.prescriptions = rxByRound[r.id] || [];
      });
    }

    admission.daily_rounds = roundsHistory;

    return res.status(200).json({ success: true, data: admission });
  } catch (error) {
    console.error('[Get Admission By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve admission details' });
  }
}

// ============================================================================
// 4. UPDATE ADMISSION DETAILS & BED TRANSFER
// ============================================================================

/**
 * PUT /api/admissions/:id
 * Updates clinical details, provisional diagnosis, or performs bed transfer.
 */
export async function updateAdmission(req, res) {
  let conn = null;
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    if (req.user.role === 'STAFF') {
      const isAuthorized = await checkStaffAdmissionAuthority(pool, req.user.id);
      if (!isAuthorized) {
        return res.status(403).json({ success: false, message: 'Your staff role cannot update admissions' });
      }
    }

    const [existingRows] = await pool.query(
      'SELECT * FROM patient_admissions WHERE id = ?',
      [id]
    );
    if (existingRows.length === 0 || existingRows[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }
    const admission = existingRows[0];

    if (admission.status !== 'ADMITTED') {
      return res.status(400).json({
        success: false,
        message: `Cannot update details for a ${admission.status.toLowerCase()} admission`,
      });
    }

    const {
      provisionalDiagnosis,
      admissionReason,
      admissionType,
      newBedId,
      transferNotes,
    } = req.body;

    conn = await pool.getConnection();
    await conn.beginTransaction();

    let currentBedId = admission.current_bed_id;
    let currentWardId = admission.current_ward_id;

    // Bed Transfer logic
    if (newBedId && parseInt(newBedId, 10) !== currentBedId) {
      const [newBedRows] = await conn.query(
        'SELECT * FROM beds WHERE id = ? AND hospital_id = ?',
        [newBedId, hospitalId]
      );
      if (newBedRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Target bed not found in your hospital' });
      }
      const newBed = newBedRows[0];
      if (newBed.status !== 'AVAILABLE') {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'BED_NOT_AVAILABLE',
          message: `Target Bed #${newBed.bed_number} is currently ${newBed.status}`,
        });
      }

      // Free old bed if any
      if (currentBedId) {
        await conn.query('UPDATE beds SET status = "AVAILABLE", updated_at = NOW() WHERE id = ?', [currentBedId]);
        await conn.query(
          'UPDATE bed_assignments SET is_active = FALSE, assigned_to = NOW() WHERE admission_id = ? AND is_active = TRUE',
          [id]
        );
      }

      // Assign new bed
      await conn.query('UPDATE beds SET status = "OCCUPIED", updated_at = NOW() WHERE id = ?', [newBed.id]);
      await conn.query(
        `INSERT INTO bed_assignments
         (hospital_id, bed_id, patient_id, admission_id, assigned_from, is_active, notes, assigned_by)
         VALUES (?, ?, ?, ?, NOW(), TRUE, ?, ?)`,
        [
          hospitalId,
          newBed.id,
          admission.patient_id,
          id,
          transferNotes || `Transferred to Bed #${newBed.bed_number}`,
          req.user.id,
        ]
      );

      currentBedId = newBed.id;
      currentWardId = newBed.ward_id;
    }

    await conn.query(
      `UPDATE patient_admissions
       SET provisional_diagnosis = COALESCE(?, provisional_diagnosis),
           admission_reason = COALESCE(?, admission_reason),
           admission_type = COALESCE(?, admission_type),
           current_ward_id = ?,
           current_bed_id = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [
        provisionalDiagnosis ? provisionalDiagnosis.trim() : null,
        admissionReason ? admissionReason.trim() : null,
        admissionType || null,
        currentWardId,
        currentBedId,
        id,
      ]
    );

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_IPD_ADMISSION',
      entityType: 'ADMISSION',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: 'Admission details updated successfully',
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Update Admission Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update admission details' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 5. DISCHARGE PATIENT
// ============================================================================

/**
 * POST /api/admissions/:id/discharge
 * Discharge patient, update discharge summary, and release assigned bed.
 */
export async function dischargePatient(req, res) {
  let conn = null;
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role check: Only Hospital Admin or Doctor can discharge
    if (!['HOSPITAL_ADMIN', 'DOCTOR'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only Hospital Administrators and Doctors have permission to discharge patients',
      });
    }

    const { dischargeDate, dischargeSummary, dischargeDoctorId } = req.body;

    if (!dischargeSummary || !dischargeSummary.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_DISCHARGE_SUMMARY',
        message: 'Discharge summary is mandatory to complete patient discharge',
      });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [admRows] = await conn.query('SELECT * FROM patient_admissions WHERE id = ?', [id]);
    if (admRows.length === 0 || admRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }
    const admission = admRows[0];

    if (admission.status !== 'ADMITTED') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'NOT_ADMITTED',
        message: `Patient is currently ${admission.status} and cannot be discharged`,
      });
    }

    // Resolve discharge doctor
    let resolvedDocId = dischargeDoctorId;
    if (req.user.role === 'DOCTOR') {
      const [dp] = await conn.query('SELECT id FROM doctor_profiles WHERE user_id = ?', [req.user.id]);
      if (dp.length > 0) resolvedDocId = dp[0].id;
    }
    if (!resolvedDocId) {
      resolvedDocId = admission.admitting_doctor_id;
    }

    const parsedDischargeDate = dischargeDate ? new Date(dischargeDate) : new Date();

    // 1. Update Admission record to DISCHARGED
    await conn.query(
      `UPDATE patient_admissions
       SET status = 'DISCHARGED',
           discharge_date = ?,
           discharge_summary = ?,
           discharge_doctor_id = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [parsedDischargeDate, dischargeSummary.trim(), resolvedDocId, id]
    );

    // 2. Free Bed and terminate active bed assignment
    if (admission.current_bed_id) {
      await conn.query(
        'UPDATE beds SET status = "AVAILABLE", updated_at = NOW() WHERE id = ?',
        [admission.current_bed_id]
      );

      await conn.query(
        `UPDATE bed_assignments
         SET is_active = FALSE, assigned_to = ?
         WHERE admission_id = ? AND is_active = TRUE`,
        [parsedDischargeDate, id]
      );
    }

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'DISCHARGE_PATIENT',
      entityType: 'ADMISSION',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Patient discharged successfully under Admission #${admission.admission_number}`,
      data: {
        admissionId: id,
        status: 'DISCHARGED',
        dischargeDate: parsedDischargeDate,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Discharge Patient Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to discharge patient' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 6. ADMISSION FORM OPTIONS & METADATA
// ============================================================================

/**
 * GET /api/admissions/meta/options
 * Returns departments, doctors, wards, and available beds for dropdown selectors.
 */
export async function getAdmissionOptions(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Active Departments
    const [departments] = await pool.query(
      `SELECT hd.id, gd.name AS department_name, gd.code AS department_code
       FROM hospital_departments hd
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hd.hospital_id = ? AND hd.is_active = 1
       ORDER BY gd.name ASC`,
      [hospitalId]
    );

    // Active Doctors
    const [doctors] = await pool.query(
      `SELECT dp.id,
              CONCAT(u.first_name, ' ', u.last_name) AS doctor_name,
              dp.specialization,
              dp.hospital_department_id,
              gd.name AS department_name
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       LEFT JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE dp.hospital_id = ? AND u.status = 'ACTIVE'
       ORDER BY doctor_name ASC`,
      [hospitalId]
    );

    // Active Wards
    const [wards] = await pool.query(
      `SELECT hw.id,
              hw.hospital_department_id,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              hw.total_beds,
              gd.name AS department_name,
              COUNT(CASE WHEN b.status = 'AVAILABLE' THEN 1 END) AS available_beds_count
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN beds b ON hw.id = b.ward_id
       WHERE hw.hospital_id = ? AND hw.status = 'ACTIVE'
       GROUP BY hw.id, hw.hospital_department_id, hw.name, hw.ward_type, hw.floor_number, hw.total_beds, gd.name
       ORDER BY hw.name ASC`,
      [hospitalId]
    );

    // Available Beds
    const [availableBeds] = await pool.query(
      `SELECT b.id,
              b.ward_id,
              b.hospital_department_id,
              b.bed_number,
              b.daily_charge,
              b.status,
              hw.name AS ward_name,
              hw.ward_type,
              gd.name AS department_name
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE b.hospital_id = ? AND b.status = 'AVAILABLE' AND hw.status = 'ACTIVE'
       ORDER BY hw.name ASC, b.bed_number ASC`,
      [hospitalId]
    );

    return res.status(200).json({
      success: true,
      data: {
        departments,
        doctors,
        wards,
        availableBeds,
      },
    });
  } catch (error) {
    console.error('[Get Admission Options Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve admission options' });
  }
}

// ============================================================================
// 7. PATIENT ADMISSIONS HISTORY & PORTAL VIEWS
// ============================================================================

/**
 * GET /api/admissions/patient/:patientId/history
 * Inpatient admission history for a specific patient.
 */
export async function getPatientAdmissionHistory(req, res) {
  try {
    const { patientId } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [rows] = await pool.query(
      `SELECT pa.*,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              hw.name AS ward_name,
              b.bed_number
       FROM patient_admissions pa
       JOIN patients p ON pa.patient_id = p.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       WHERE pa.patient_id = ? AND pa.hospital_id = ?
       ORDER BY pa.admission_date DESC`,
      [patientId, hospitalId]
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('[Get Patient Admission History Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve patient admission history' });
  }
}

/**
 * GET /api/admissions/patient/my-admissions
 * Retrieve the authenticated patient's own admission records.
 */
export async function getMyAdmissions(req, res) {
  try {
    const pool = getDbPool();
    const [patientRows] = await pool.query(
      'SELECT id, hospital_id FROM patients WHERE user_id = ?',
      [req.user.id]
    );

    if (patientRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }

    const patient = patientRows[0];

    const [rows] = await pool.query(
      `SELECT pa.id,
              pa.admission_number,
              pa.admission_date,
              pa.admission_type,
              pa.admission_reason,
              pa.provisional_diagnosis,
              pa.status,
              pa.discharge_date,
              pa.discharge_summary,
              CONCAT(u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
              dp.specialization AS doctor_specialization,
              gd.name AS department_name,
              hw.name AS ward_name,
              hw.ward_type,
              b.bed_number,
              h.name AS hospital_name
       FROM patient_admissions pa
       JOIN hospitals h ON pa.hospital_id = h.id
       JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN hospital_departments hd ON pa.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN hospital_wards hw ON pa.current_ward_id = hw.id
       LEFT JOIN beds b ON pa.current_bed_id = b.id
       WHERE pa.patient_id = ?
       ORDER BY pa.admission_date DESC`,
      [patient.id]
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('[Get My Admissions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve your admissions' });
  }
}
