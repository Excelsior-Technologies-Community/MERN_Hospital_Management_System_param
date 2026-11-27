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

// ============================================================================
// 1. GET ALL WARDS (WITH BED OCCUPANCY STATS)
// ============================================================================

/**
 * GET /api/wards
 * Query params: search, status, departmentId, page, limit
 */
export async function getWards(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      search = '',
      status = 'ALL',
      departmentId,
      page = 1,
      limit = 50,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['hw.hospital_id = ?'];
    const params = [hospitalId];

    if (status && status !== 'ALL') {
      conditions.push('hw.status = ?');
      params.push(status);
    }

    if (departmentId) {
      conditions.push('hw.hospital_department_id = ?');
      params.push(parseInt(departmentId, 10));
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(hw.name LIKE ? OR hw.floor_number LIKE ? OR gd.name LIKE ?)');
      params.push(term, term, term);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Total count for pagination
    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT hw.id) AS total
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Fetch wards with bed counts and department name
    const [rows] = await pool.query(
      `SELECT hw.id,
              hw.hospital_id,
              hw.hospital_department_id,
              hw.name,
              hw.ward_type,
              hw.floor_number,
              hw.total_beds,
              hw.status,
              hw.created_at,
              hw.updated_at,
              gd.name AS department_name,
              gd.code AS department_code,
              COUNT(b.id) AS actual_beds_count,
              COUNT(CASE WHEN b.status = 'AVAILABLE' THEN 1 END) AS available_beds_count,
              COUNT(CASE WHEN b.status = 'OCCUPIED' THEN 1 END) AS occupied_beds_count,
              COUNT(CASE WHEN b.status = 'MAINTENANCE' THEN 1 END) AS maintenance_beds_count
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       LEFT JOIN beds b ON hw.id = b.ward_id
       ${whereClause}
       GROUP BY hw.id, hw.hospital_id, hw.hospital_department_id, hw.name, hw.ward_type,
                hw.floor_number, hw.total_beds, hw.status, hw.created_at, hw.updated_at,
                gd.name, gd.code
       ORDER BY hw.name ASC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        wards: rows,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Wards Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve hospital wards' });
  }
}

// ============================================================================
// 2. GET SINGLE WARD BY ID (WITH BEDS LIST & OCCUPANCY)
// ============================================================================

/**
 * GET /api/wards/:id
 */
export async function getWardById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [wardRows] = await pool.query(
      `SELECT hw.*,
              gd.name AS department_name,
              gd.code AS department_code
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hw.id = ?`,
      [id]
    );

    if (wardRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ward not found' });
    }

    const ward = wardRows[0];

    // Hospital tenant isolation check
    if (hospitalId && ward.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Ward not found in your hospital' });
    }

    // Fetch beds in this ward with active occupant details
    const [beds] = await pool.query(
      `SELECT b.*,
              pa.id AS active_admission_id,
              pa.admission_number,
              p.id AS patient_id,
              CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              p.uhid AS patient_uhid,
              ba.assigned_from
       FROM beds b
       LEFT JOIN bed_assignments ba ON b.id = ba.bed_id AND ba.is_active = TRUE
       LEFT JOIN patient_admissions pa ON ba.admission_id = pa.id
       LEFT JOIN patients p ON ba.patient_id = p.id
       WHERE b.ward_id = ?
       ORDER BY b.bed_number ASC`,
      [id]
    );

    ward.beds = beds;

    return res.status(200).json({ success: true, data: ward });
  } catch (error) {
    console.error('[Get Ward By ID Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve ward details' });
  }
}

// ============================================================================
// 3. CREATE WARD (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * POST /api/wards
 * Body: { hospitalDepartmentId, name, ward_type, floor_number, total_beds, status }
 */
export async function createWard(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can create hospital wards',
      });
    }

    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      hospitalDepartmentId,
      name,
      ward_type = 'GENERAL',
      floor_number,
      total_beds = 0,
      status = 'ACTIVE',
    } = req.body;

    if (!hospitalDepartmentId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_DEPARTMENT',
        message: 'Department is required for ward creation. Wards must be organized department-wise.',
      });
    }

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_NAME',
        message: 'Ward name / identifier is required',
      });
    }

    const validWardTypes = ['GENERAL', 'SEMI_PRIVATE', 'PRIVATE', 'ICU', 'CCU', 'NICU', 'EMERGENCY'];
    if (!validWardTypes.includes(ward_type)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_WARD_TYPE',
        message: `Ward type must be one of: ${validWardTypes.join(', ')}`,
      });
    }

    const validStatuses = ['ACTIVE', 'INACTIVE', 'MAINTENANCE'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_STATUS',
        message: `Status must be one of: ${validStatuses.join(', ')}`,
      });
    }

    // Verify Department belongs to this hospital and is active
    const [deptRows] = await pool.query(
      'SELECT id FROM hospital_departments WHERE id = ? AND hospital_id = ? AND is_active = 1',
      [hospitalDepartmentId, hospitalId]
    );

    if (deptRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'DEPARTMENT_NOT_FOUND',
        message: 'Hospital department not found or inactive in your hospital',
      });
    }

    // Verify Ward Name uniqueness within this hospital
    const [existing] = await pool.query(
      'SELECT id FROM hospital_wards WHERE hospital_id = ? AND name = ?',
      [hospitalId, name.trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'WARD_NAME_EXISTS',
        message: `A ward named "${name.trim()}" already exists in your hospital`,
      });
    }

    const parsedTotalBeds = Math.max(0, parseInt(total_beds, 10) || 0);

    const [result] = await pool.query(
      `INSERT INTO hospital_wards (
        hospital_id, hospital_department_id, name, ward_type, floor_number, total_beds, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        hospitalDepartmentId,
        name.trim(),
        ward_type,
        floor_number ? String(floor_number).trim() : null,
        parsedTotalBeds,
        status,
      ]
    );

    const newWardId = result.insertId;

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'CREATE_WARD',
      description: `Created ward "${name.trim()}" (${ward_type}) with ${parsedTotalBeds} planned beds`,
    });

    const [newWard] = await pool.query(
      `SELECT hw.*, gd.name AS department_name
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hw.id = ?`,
      [newWardId]
    );

    return res.status(201).json({
      success: true,
      message: 'Ward created successfully',
      data: newWard[0],
    });
  } catch (error) {
    console.error('[Create Ward Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to create ward' });
  }
}

// ============================================================================
// 4. UPDATE WARD (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * PUT /api/wards/:id
 * Body: { hospitalDepartmentId, name, ward_type, floor_number, total_beds, status }
 */
export async function updateWard(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can update hospital wards',
      });
    }

    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [existingRows] = await pool.query(
      'SELECT * FROM hospital_wards WHERE id = ?',
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ward not found' });
    }

    const currentWard = existingRows[0];

    if (hospitalId && currentWard.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Ward not found in your hospital' });
    }

    const {
      hospitalDepartmentId,
      name,
      ward_type,
      floor_number,
      total_beds,
      status,
    } = req.body;

    // Check occupied beds if status change is attempted
    if (status && status !== currentWard.status && ['INACTIVE', 'MAINTENANCE'].includes(status)) {
      const [occupiedBeds] = await pool.query(
        'SELECT COUNT(*) AS total FROM beds WHERE ward_id = ? AND status = "OCCUPIED"',
        [id]
      );
      if (occupiedBeds[0]?.total > 0) {
        return res.status(400).json({
          success: false,
          code: 'WARD_HAS_OCCUPIED_BEDS',
          message: `Cannot change ward status to ${status} because ${occupiedBeds[0].total} bed(s) in this ward are currently occupied by patients. Discharge or transfer patients first.`,
        });
      }
    }

    // Check unique name if name is updated
    const updatedName = name !== undefined ? name.trim() : currentWard.name;
    if (name !== undefined) {
      if (!updatedName) {
        return res.status(400).json({ success: false, message: 'Ward name cannot be empty' });
      }
      const [duplicateRows] = await pool.query(
        'SELECT id FROM hospital_wards WHERE hospital_id = ? AND name = ? AND id != ?',
        [hospitalId, updatedName, id]
      );
      if (duplicateRows.length > 0) {
        return res.status(409).json({
          success: false,
          code: 'WARD_NAME_EXISTS',
          message: `A ward named "${updatedName}" already exists in your hospital`,
        });
      }
    }

    let updatedDeptId = currentWard.hospital_department_id;
    if (hospitalDepartmentId && hospitalDepartmentId !== currentWard.hospital_department_id) {
      const [deptCheck] = await pool.query(
        'SELECT id FROM hospital_departments WHERE id = ? AND hospital_id = ? AND is_active = 1',
        [hospitalDepartmentId, hospitalId]
      );
      if (deptCheck.length === 0) {
        return res.status(404).json({ success: false, message: 'Target hospital department not found' });
      }
      updatedDeptId = hospitalDepartmentId;
    }

    const updatedType = ward_type !== undefined ? ward_type : currentWard.ward_type;
    const updatedFloor = floor_number !== undefined ? (floor_number ? String(floor_number).trim() : null) : currentWard.floor_number;
    const updatedTotalBeds = total_beds !== undefined ? Math.max(0, parseInt(total_beds, 10) || 0) : currentWard.total_beds;
    const updatedStatus = status !== undefined ? status : currentWard.status;

    await pool.query(
      `UPDATE hospital_wards
       SET hospital_department_id = ?,
           name = ?,
           ward_type = ?,
           floor_number = ?,
           total_beds = ?,
           status = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [updatedDeptId, updatedName, updatedType, updatedFloor, updatedTotalBeds, updatedStatus, id]
    );

    // If department was changed, also update all associated beds' hospital_department_id for relational consistency
    if (updatedDeptId !== currentWard.hospital_department_id) {
      await pool.query(
        'UPDATE beds SET hospital_department_id = ?, updated_at = NOW() WHERE ward_id = ?',
        [updatedDeptId, id]
      );
    }

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'UPDATE_WARD',
      description: `Updated ward "${updatedName}" details (status: ${updatedStatus})`,
    });

    const [updatedRows] = await pool.query(
      `SELECT hw.*, gd.name AS department_name
       FROM hospital_wards hw
       LEFT JOIN hospital_departments hd ON hw.hospital_department_id = hd.id
       LEFT JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hw.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Ward updated successfully',
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('[Update Ward Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update ward' });
  }
}

// ============================================================================
// 5. DELETE WARD (HOSPITAL ADMIN ONLY)
// ============================================================================

/**
 * DELETE /api/wards/:id
 */
export async function deleteWard(req, res) {
  try {
    if (req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Hospital Administrators can delete hospital wards',
      });
    }

    const { id } = req.params;
    const pool = getDbPool();
    const hospitalId = await resolveHospitalId(pool, req.user);

    const [wardRows] = await pool.query('SELECT * FROM hospital_wards WHERE id = ?', [id]);
    if (wardRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ward not found' });
    }

    const ward = wardRows[0];
    if (hospitalId && ward.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Ward not found in your hospital' });
    }

    // Check if ward has any beds (especially occupied ones)
    const [bedCountRows] = await pool.query(
      'SELECT COUNT(*) AS total, COUNT(CASE WHEN status = "OCCUPIED" THEN 1 END) AS occupied FROM beds WHERE ward_id = ?',
      [id]
    );

    if (bedCountRows[0]?.occupied > 0) {
      return res.status(400).json({
        success: false,
        code: 'WARD_HAS_OCCUPIED_BEDS',
        message: 'Cannot delete ward with active patients occupying beds. Discharge or transfer patients first.',
      });
    }

    if (bedCountRows[0]?.total > 0) {
      return res.status(400).json({
        success: false,
        code: 'WARD_HAS_BEDS',
        message: `This ward currently contains ${bedCountRows[0].total} bed(s). Please remove or reassign all beds before deleting the ward.`,
      });
    }

    await pool.query('DELETE FROM hospital_wards WHERE id = ?', [id]);

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      activityType: 'DELETE_WARD',
      description: `Deleted empty ward "${ward.name}" (ID #${id})`,
    });

    return res.status(200).json({
      success: true,
      message: `Ward "${ward.name}" deleted successfully`,
    });
  } catch (error) {
    console.error('[Delete Ward Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete ward' });
  }
}
