import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';

/**
 * Helper to resolve hospital ID from authenticated user context
 */
async function resolveHospitalId(pool, user) {
  if (user.hospitalId) return user.hospitalId;
  if (user.hospital_id) return user.hospital_id;

  if (user.role === 'DOCTOR') {
    const [dp] = await pool.query('SELECT hospital_id FROM doctor_profiles WHERE user_id = ?', [user.id]);
    if (dp.length > 0) return dp[0].hospital_id;
  } else if (user.role === 'STAFF') {
    const [sp] = await pool.query('SELECT hospital_id FROM hospital_staff_profiles WHERE user_id = ?', [user.id]);
    if (sp.length > 0) return sp[0].hospital_id;
  }
  return null;
}

/**
 * Helper to verify staff authorization (disallowing lab techs and pharmacists)
 */
async function checkStaffBedAuthority(pool, userId) {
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

  if (['PHARMACIST', 'LAB_TECHNICIAN'].includes(staff.staff_type)) {
    return false;
  }
  if (['CHIEF_PHARMACIST', 'DISPENSING_PHARMACIST', 'SR_LAB_TECH', 'LAB_TECHNICIAN'].includes(staff.designation_code)) {
    return false;
  }
  return true;
}

// ============================================================================
// 1. GET ALL BEDS
// ============================================================================

/**
 * GET /api/beds
 * Query params: search, status, wardId, departmentId, page, limit
 */
export async function getBeds(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      search = '',
      status = 'ALL',
      wardId,
      departmentId,
      page = 1,
      limit = 50,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['b.hospital_id = ?'];
    const params = [hospitalId];

    if (status && status !== 'ALL') {
      conditions.push('b.status = ?');
      params.push(status);
    }

    if (wardId) {
      conditions.push('b.ward_id = ?');
      params.push(parseInt(wardId, 10));
    }

    if (departmentId) {
      conditions.push('b.hospital_department_id = ?');
      params.push(parseInt(departmentId, 10));
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(b.bed_number LIKE ? OR hw.name LIKE ? OR gd.name LIKE ? OR p.uhid LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ?)');
      params.push(term, term, term, term, term);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Total count for pagination
    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT b.id) AS total
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN bed_assignments ba ON b.id = ba.bed_id AND ba.is_active = TRUE
       LEFT JOIN patients p ON ba.patient_id = p.id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Fetch beds with ward, department, and active occupant details
    const [rows] = await pool.query(
      `SELECT b.id,
              b.hospital_id,
              b.hospital_department_id,
              b.ward_id,
              b.bed_number,
              b.daily_charge,
              b.status,
              b.created_at,
              b.updated_at,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              hw.status AS ward_status,
              gd.name AS department_name,
              gd.code AS department_code,
              ba.id AS active_assignment_id,
              ba.assigned_from,
              ba.notes AS assignment_notes,
              pa.id AS active_admission_id,
              pa.admission_number,
              pa.admission_date,
              p.id AS occupant_patient_id,
              CONCAT(p.first_name, ' ', p.last_name) AS occupant_name,
              p.uhid AS occupant_uhid,
              p.gender AS occupant_gender,
              p.date_of_birth AS occupant_dob,
              CONCAT(u.first_name, ' ', u.last_name) AS admitting_doctor_name
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN bed_assignments ba ON b.id = ba.bed_id AND ba.is_active = TRUE
       LEFT JOIN patient_admissions pa ON ba.admission_id = pa.id
       LEFT JOIN patients p ON ba.patient_id = p.id
       LEFT JOIN doctor_profiles dp ON pa.admitting_doctor_id = dp.id
       LEFT JOIN users u ON dp.user_id = u.id
       ${whereClause}
       ORDER BY hw.name ASC, b.bed_number ASC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        beds: rows,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Beds Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve hospital beds' });
  }
}

// ============================================================================
// 2. GET SINGLE BED BY ID (WITH ASSIGNMENT HISTORY)
// ============================================================================

/**
 * GET /api/beds/:id
 */
export async function getBedById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [bedRows] = await pool.query(
      `SELECT b.*,
              hw.name AS ward_name,
              hw.ward_type,
              hw.floor_number,
              hw.status AS ward_status,
              gd.name AS department_name,
              gd.code AS department_code,
              ba.id AS active_assignment_id,
              ba.assigned_from,
              ba.notes AS assignment_notes,
              pa.id AS active_admission_id,
              pa.admission_number,
              p.id AS occupant_patient_id,
              CONCAT(p.first_name, ' ', p.last_name) AS occupant_name,
              p.uhid AS occupant_uhid,
              p.gender AS occupant_gender
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN bed_assignments ba ON b.id = ba.bed_id AND ba.is_active = TRUE
       LEFT JOIN patient_admissions pa ON ba.admission_id = pa.id
       LEFT JOIN patients p ON ba.patient_id = p.id
       WHERE b.id = ?`,
      [id]
    );

    if (bedRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }

    const bed = bedRows[0];

    // Hospital tenant isolation check
    if (hospitalId && bed.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Bed not found in your hospital' });
    }

    // Fetch assignment history
    const [historyRows] = await pool.query(
      `SELECT ba.*,
              pa.admission_number,
              pa.admission_date,
              pa.discharge_date,
              p.uhid AS patient_uhid,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              CONCAT(u.first_name, ' ', u.last_name) AS assigned_by_name
       FROM bed_assignments ba
       LEFT JOIN patient_admissions pa ON ba.admission_id = pa.id
       LEFT JOIN patients p ON ba.patient_id = p.id
       LEFT JOIN users u ON ba.assigned_by = u.id
       WHERE ba.bed_id = ?
       ORDER BY ba.assigned_from DESC`,
      [id]
    );

    bed.assignment_history = historyRows;

    return res.status(200).json({ success: true, data: bed });
  } catch (error) {
    console.error('[Get Bed By ID Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve bed details' });
  }
}

// ============================================================================
// 3. CREATE BED (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * POST /api/beds
 * Body: { wardId, bedNumber, dailyCharge, status }
 */
export async function createBed(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can create hospital beds',
      });
    }

    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      wardId,
      bedNumber,
      dailyCharge = 0.00,
      status = 'AVAILABLE',
    } = req.body;

    if (!wardId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_WARD',
        message: 'Ward ID is required to create a bed',
      });
    }

    if (!bedNumber || !bedNumber.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_BED_NUMBER',
        message: 'Bed number / identifier is required',
      });
    }

    const validStatuses = ['AVAILABLE', 'MAINTENANCE'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_INITIAL_STATUS',
        message: 'Initial bed status must be either AVAILABLE or MAINTENANCE. Occupancy is managed through patient admissions.',
      });
    }

    const parsedCharge = parseFloat(dailyCharge) || 0.00;
    if (parsedCharge < 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_DAILY_CHARGE',
        message: 'Daily charge cannot be negative',
      });
    }

    // Verify Ward exists and belongs to this hospital
    const [wardRows] = await pool.query(
      'SELECT id, hospital_department_id, name, total_beds, status FROM hospital_wards WHERE id = ? AND hospital_id = ?',
      [wardId, hospitalId]
    );

    if (wardRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'WARD_NOT_FOUND',
        message: 'Selected ward not found in your hospital',
      });
    }

    const ward = wardRows[0];

    // Enforce uniqueness of bed number within this ward
    const [existing] = await pool.query(
      'SELECT id FROM beds WHERE ward_id = ? AND bed_number = ?',
      [wardId, bedNumber.trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'BED_NUMBER_EXISTS',
        message: `Bed "${bedNumber.trim()}" already exists in ward "${ward.name}"`,
      });
    }

    // Insert Bed
    const [insertResult] = await pool.query(
      `INSERT INTO beds (hospital_id, hospital_department_id, ward_id, bed_number, daily_charge, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        ward.hospital_department_id,
        wardId,
        bedNumber.trim(),
        parsedCharge,
        status,
      ]
    );

    const newBedId = insertResult.insertId;

    // Keep total_beds aligned if actual beds count exceeds current total_beds setting
    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM beds WHERE ward_id = ?', [wardId]);
    if (countRows[0]?.total > ward.total_beds) {
      await pool.query('UPDATE hospital_wards SET total_beds = ?, updated_at = NOW() WHERE id = ?', [
        countRows[0].total,
        wardId,
      ]);
    }

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'CREATE_BED',
      description: `Created Bed "${bedNumber.trim()}" in Ward "${ward.name}" with rate ₹${parsedCharge}/day`,
    });

    const [newBedRows] = await pool.query(
      `SELECT b.*, hw.name AS ward_name, hw.ward_type, gd.name AS department_name
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE b.id = ?`,
      [newBedId]
    );

    return res.status(201).json({
      success: true,
      message: 'Bed created successfully',
      data: newBedRows[0],
    });
  } catch (error) {
    console.error('[Create Bed Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to create bed' });
  }
}

// ============================================================================
// 4. UPDATE BED (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * PUT /api/beds/:id
 * Body: { bedNumber, dailyCharge, status, wardId }
 */
export async function updateBed(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can update hospital beds',
      });
    }

    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [existingRows] = await pool.query(
      'SELECT b.*, hw.name AS ward_name FROM beds b JOIN hospital_wards hw ON b.ward_id = hw.id WHERE b.id = ?',
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }

    const currentBed = existingRows[0];

    if (hospitalId && currentBed.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Bed not found in your hospital' });
    }

    const {
      bedNumber,
      dailyCharge,
      status,
      wardId,
    } = req.body;

    // Occupied bed status protection
    if (currentBed.status === 'OCCUPIED') {
      if (status !== undefined && status !== 'OCCUPIED') {
        return res.status(400).json({
          success: false,
          code: 'OCCUPIED_BED_STATUS_PROTECTED',
          message: 'This bed is currently occupied by an admitted patient. Changing status to AVAILABLE or MAINTENANCE directly is prohibited. Discharge the patient or perform a bed transfer to free the bed.',
        });
      }
      if (wardId !== undefined && parseInt(wardId, 10) !== currentBed.ward_id) {
        return res.status(400).json({
          success: false,
          code: 'OCCUPIED_BED_CANNOT_BE_MOVED',
          message: 'Cannot move an occupied bed to another ward while a patient is admitted in it. Transfer or discharge the patient first.',
        });
      }
    }

    let targetWardId = currentBed.ward_id;
    let targetDeptId = currentBed.hospital_department_id;

    if (wardId !== undefined && parseInt(wardId, 10) !== currentBed.ward_id) {
      const [targetWardRows] = await pool.query(
        'SELECT id, hospital_department_id, name FROM hospital_wards WHERE id = ? AND hospital_id = ?',
        [wardId, hospitalId]
      );
      if (targetWardRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Target ward not found in your hospital' });
      }
      targetWardId = targetWardRows[0].id;
      targetDeptId = targetWardRows[0].hospital_department_id;
    }

    const updatedBedNumber = bedNumber !== undefined ? bedNumber.trim() : currentBed.bed_number;
    if (!updatedBedNumber) {
      return res.status(400).json({ success: false, message: 'Bed number cannot be empty' });
    }

    // Check duplicate bed number in target ward
    if (updatedBedNumber !== currentBed.bed_number || targetWardId !== currentBed.ward_id) {
      const [duplicate] = await pool.query(
        'SELECT id FROM beds WHERE ward_id = ? AND bed_number = ? AND id != ?',
        [targetWardId, updatedBedNumber, id]
      );
      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          code: 'BED_NUMBER_EXISTS',
          message: `Bed "${updatedBedNumber}" already exists in the selected ward`,
        });
      }
    }

    let updatedCharge = currentBed.daily_charge;
    if (dailyCharge !== undefined) {
      const parsedCharge = parseFloat(dailyCharge);
      if (isNaN(parsedCharge) || parsedCharge < 0) {
        return res.status(400).json({ success: false, message: 'Daily charge must be a non-negative number' });
      }
      updatedCharge = parsedCharge;
    }

    let updatedStatus = currentBed.status;
    if (status !== undefined) {
      const validStatuses = ['AVAILABLE', 'MAINTENANCE', 'OCCUPIED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: `Invalid status: ${status}` });
      }
      // If setting to OCCUPIED manually without an active admission assignment, reject
      if (status === 'OCCUPIED' && currentBed.status !== 'OCCUPIED') {
        return res.status(400).json({
          success: false,
          code: 'MANUAL_OCCUPANCY_PROHIBITED',
          message: 'Beds cannot be manually set to OCCUPIED. Allocate the bed via IPD admission or patient transfer.',
        });
      }
      updatedStatus = status;
    }

    await pool.query(
      `UPDATE beds
       SET ward_id = ?,
           hospital_department_id = ?,
           bed_number = ?,
           daily_charge = ?,
           status = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [targetWardId, targetDeptId, updatedBedNumber, updatedCharge, updatedStatus, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'UPDATE_BED',
      description: `Updated Bed "${updatedBedNumber}" (status: ${updatedStatus}, charge: ₹${updatedCharge})`,
    });

    const [updatedBed] = await pool.query(
      `SELECT b.*, hw.name AS ward_name, hw.ward_type, gd.name AS department_name
       FROM beds b
       JOIN hospital_wards hw ON b.ward_id = hw.id
       LEFT JOIN hospital_departments hd ON b.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE b.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Bed updated successfully',
      data: updatedBed[0],
    });
  } catch (error) {
    console.error('[Update Bed Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update bed' });
  }
}

// ============================================================================
// 5. DELETE BED (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * DELETE /api/beds/:id
 */
export async function deleteBed(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can delete hospital beds',
      });
    }

    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [bedRows] = await pool.query('SELECT * FROM beds WHERE id = ?', [id]);
    if (bedRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }

    const bed = bedRows[0];
    if (hospitalId && bed.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Bed not found in your hospital' });
    }

    // Protection against deleting occupied beds
    if (bed.status === 'OCCUPIED') {
      return res.status(400).json({
        success: false,
        code: 'OCCUPIED_BED_CANNOT_BE_DELETED',
        message: 'Cannot delete a bed that is currently occupied by an admitted patient. Discharge or transfer the patient first.',
      });
    }

    // Check if historical assignments exist
    const [assignRows] = await pool.query('SELECT COUNT(*) AS total FROM bed_assignments WHERE bed_id = ?', [id]);
    if (assignRows[0]?.total > 0) {
      return res.status(400).json({
        success: false,
        code: 'BED_HAS_ASSIGNMENT_HISTORY',
        message: `This bed has ${assignRows[0].total} historical patient assignment records and cannot be permanently deleted. Set its status to MAINTENANCE instead to decommission it.`,
      });
    }

    await pool.query('DELETE FROM beds WHERE id = ?', [id]);

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'DELETE_BED',
      description: `Deleted Bed "${bed.bed_number}" (ID #${id}) from Ward #${bed.ward_id}`,
    });

    return res.status(200).json({
      success: true,
      message: `Bed "${bed.bed_number}" deleted successfully`,
    });
  } catch (error) {
    console.error('[Delete Bed Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete bed' });
  }
}

// ============================================================================
// 6. ALLOCATE BED TO ADMITTED PATIENT
// ============================================================================

/**
 * POST /api/beds/allocate
 * Body: { admissionId, bedId, notes }
 */
export async function allocateBed(req, res) {
  let conn = null;
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Check staff permissions
    if (req.user.role === 'STAFF') {
      const isAuthorized = await checkStaffBedAuthority(pool, req.user.id);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED_STAFF_ROLE',
          message: 'Your staff designation does not have permission to allocate beds',
        });
      }
    }

    const { admissionId, bedId, notes } = req.body;

    if (!admissionId || !bedId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Both admissionId and bedId are required',
      });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Lock Admission
    const [admRows] = await conn.query(
      'SELECT * FROM patient_admissions WHERE id = ? FOR UPDATE',
      [admissionId]
    );

    if (admRows.length === 0 || admRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }

    const admission = admRows[0];

    if (admission.status !== 'ADMITTED') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'PATIENT_NOT_ADMITTED',
        message: `Cannot allocate bed for a ${admission.status.toLowerCase()} admission`,
      });
    }

    // 2. Lock Target Bed
    const [bedRows] = await conn.query(
      'SELECT * FROM beds WHERE id = ? FOR UPDATE',
      [bedId]
    );

    if (bedRows.length === 0 || bedRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Bed not found in your hospital' });
    }

    const targetBed = bedRows[0];

    if (targetBed.status !== 'AVAILABLE') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'BED_NOT_AVAILABLE',
        message: `Selected Bed #${targetBed.bed_number} is currently ${targetBed.status} and cannot be assigned`,
      });
    }

    const oldBedId = admission.current_bed_id;

    // 3. Release old bed if patient already had one
    if (oldBedId && oldBedId !== targetBed.id) {
      await conn.query('UPDATE beds SET status = "AVAILABLE", updated_at = NOW() WHERE id = ?', [oldBedId]);
      await conn.query(
        'UPDATE bed_assignments SET is_active = FALSE, assigned_to = NOW() WHERE admission_id = ? AND is_active = TRUE',
        [admissionId]
      );
    }

    // 4. Mark target bed OCCUPIED
    await conn.query('UPDATE beds SET status = "OCCUPIED", updated_at = NOW() WHERE id = ?', [targetBed.id]);

    // 5. Create new active assignment
    const [assignResult] = await conn.query(
      `INSERT INTO bed_assignments
       (hospital_id, bed_id, patient_id, admission_id, assigned_from, is_active, notes, assigned_by)
       VALUES (?, ?, ?, ?, NOW(), TRUE, ?, ?)`,
      [
        hospitalId,
        targetBed.id,
        admission.patient_id,
        admissionId,
        notes || (oldBedId ? `Bed re-allocated to Bed #${targetBed.bed_number}` : `Initial bed allocation Bed #${targetBed.bed_number}`),
        req.user.id,
      ]
    );

    // 6. Update admission record
    await conn.query(
      `UPDATE patient_admissions
       SET current_bed_id = ?,
           current_ward_id = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [targetBed.id, targetBed.ward_id, admissionId]
    );

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'ALLOCATE_BED',
      description: `Allocated Bed #${targetBed.bed_number} to Admission #${admission.admission_number}`,
    });

    return res.status(200).json({
      success: true,
      message: `Bed #${targetBed.bed_number} allocated successfully`,
      data: {
        admissionId,
        admissionNumber: admission.admission_number,
        bedId: targetBed.id,
        bedNumber: targetBed.bed_number,
        wardId: targetBed.ward_id,
        assignmentId: assignResult.insertId,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Allocate Bed Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to allocate bed' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 7. TRANSFER BED
// ============================================================================

/**
 * POST /api/beds/transfer
 * Body: { admissionId, targetBedId, transferNotes }
 */
export async function transferBed(req, res) {
  let conn = null;
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    if (req.user.role === 'STAFF') {
      const isAuthorized = await checkStaffBedAuthority(pool, req.user.id);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED_STAFF_ROLE',
          message: 'Your staff designation does not have permission to transfer beds',
        });
      }
    }

    const { admissionId, targetBedId, transferNotes } = req.body;

    if (!admissionId || !targetBedId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Both admissionId and targetBedId are required for bed transfer',
      });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Lock Admission
    const [admRows] = await conn.query(
      'SELECT * FROM patient_admissions WHERE id = ? FOR UPDATE',
      [admissionId]
    );

    if (admRows.length === 0 || admRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Admission not found in your hospital' });
    }

    const admission = admRows[0];

    if (admission.status !== 'ADMITTED') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'PATIENT_NOT_ADMITTED',
        message: `Cannot transfer bed for a ${admission.status.toLowerCase()} admission`,
      });
    }

    if (admission.current_bed_id === parseInt(targetBedId, 10)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'SAME_BED',
        message: 'Patient is already assigned to this bed',
      });
    }

    // 2. Lock Target Bed
    const [targetBedRows] = await conn.query(
      'SELECT b.*, hw.name AS ward_name FROM beds b JOIN hospital_wards hw ON b.ward_id = hw.id WHERE b.id = ? FOR UPDATE',
      [targetBedId]
    );

    if (targetBedRows.length === 0 || targetBedRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Target bed not found in your hospital' });
    }

    const targetBed = targetBedRows[0];

    if (targetBed.status !== 'AVAILABLE') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'BED_NOT_AVAILABLE',
        message: `Target Bed #${targetBed.bed_number} is currently ${targetBed.status}`,
      });
    }

    const oldBedId = admission.current_bed_id;
    let oldBedNumber = 'N/A';

    // 3. Free old bed and terminate active assignment
    if (oldBedId) {
      const [oldBedRows] = await conn.query('SELECT bed_number FROM beds WHERE id = ?', [oldBedId]);
      if (oldBedRows.length > 0) oldBedNumber = oldBedRows[0].bed_number;

      await conn.query('UPDATE beds SET status = "AVAILABLE", updated_at = NOW() WHERE id = ?', [oldBedId]);
      await conn.query(
        'UPDATE bed_assignments SET is_active = FALSE, assigned_to = NOW() WHERE admission_id = ? AND is_active = TRUE',
        [admissionId]
      );
    }

    // 4. Mark target bed OCCUPIED
    await conn.query('UPDATE beds SET status = "OCCUPIED", updated_at = NOW() WHERE id = ?', [targetBed.id]);

    // 5. Create new active assignment
    const [assignResult] = await conn.query(
      `INSERT INTO bed_assignments
       (hospital_id, bed_id, patient_id, admission_id, assigned_from, is_active, notes, assigned_by)
       VALUES (?, ?, ?, ?, NOW(), TRUE, ?, ?)`,
      [
        hospitalId,
        targetBed.id,
        admission.patient_id,
        admissionId,
        transferNotes || `Transferred from Bed #${oldBedNumber} to Bed #${targetBed.bed_number} (${targetBed.ward_name})`,
        req.user.id,
      ]
    );

    // 6. Update admission current bed & ward
    await conn.query(
      `UPDATE patient_admissions
       SET current_bed_id = ?,
           current_ward_id = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [targetBed.id, targetBed.ward_id, admissionId]
    );

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'TRANSFER_BED',
      description: `Transferred Admission #${admission.admission_number} from Bed #${oldBedNumber} to Bed #${targetBed.bed_number}`,
    });

    return res.status(200).json({
      success: true,
      message: `Bed transferred successfully to Bed #${targetBed.bed_number}`,
      data: {
        admissionId,
        admissionNumber: admission.admission_number,
        fromBedId: oldBedId,
        fromBedNumber: oldBedNumber,
        toBedId: targetBed.id,
        toBedNumber: targetBed.bed_number,
        toWardId: targetBed.ward_id,
        toWardName: targetBed.ward_name,
        assignmentId: assignResult.insertId,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Transfer Bed Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to transfer bed' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 8. BED & WARD OCCUPANCY METRICS / OVERVIEW
// ============================================================================

/**
 * GET /api/beds/overview/metrics
 * Returns aggregated stats for hospital admin dashboard and ward management.
 */
export async function getBedMetrics(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const [wardStats] = await pool.query(
      `SELECT COUNT(*) AS total_wards,
              COUNT(CASE WHEN status = 'ACTIVE' THEN 1 END) AS active_wards,
              COUNT(CASE WHEN status = 'INACTIVE' THEN 1 END) AS inactive_wards,
              COUNT(CASE WHEN status = 'MAINTENANCE' THEN 1 END) AS maintenance_wards
       FROM hospital_wards
       WHERE hospital_id = ?`,
      [hospitalId]
    );

    const [bedStats] = await pool.query(
      `SELECT COUNT(*) AS total_beds,
              COUNT(CASE WHEN status = 'AVAILABLE' THEN 1 END) AS available_beds,
              COUNT(CASE WHEN status = 'OCCUPIED' THEN 1 END) AS occupied_beds,
              COUNT(CASE WHEN status = 'MAINTENANCE' THEN 1 END) AS maintenance_beds
       FROM beds
       WHERE hospital_id = ?`,
      [hospitalId]
    );

    const total = bedStats[0]?.total_beds || 0;
    const occupied = bedStats[0]?.occupied_beds || 0;
    const occupancyRate = total > 0 ? ((occupied / total) * 100).toFixed(1) : 0;

    return res.status(200).json({
      success: true,
      data: {
        wards: wardStats[0],
        beds: bedStats[0],
        occupancyRate: Number(occupancyRate),
      },
    });
  } catch (error) {
    console.error('[Get Bed Metrics Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve bed metrics' });
  }
}
