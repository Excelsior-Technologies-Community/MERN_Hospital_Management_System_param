import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';

/**
 * GET /api/departments/global
 * Retrieve active departments from the Global Department Master.
 * Optional query: ?availableOnly=true to filter out departments already assigned to the hospital.
 */
export async function getGlobalDepartments(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.hospitalId;
    const { availableOnly } = req.query;

    let query = `
      SELECT id, code, name, description, is_active, created_at, updated_at
      FROM global_departments
      WHERE is_active = TRUE
    `;
    const params = [];

    if (availableOnly === 'true' && hospitalId) {
      query += `
        AND id NOT IN (
          SELECT global_department_id
          FROM hospital_departments
          WHERE hospital_id = ?
        )
      `;
      params.push(hospitalId);
    }

    query += ' ORDER BY name ASC';

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'Global departments retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Global Departments Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve global departments',
    });
  }
}

/**
 * GET /api/departments
 * Retrieve departments assigned to the currently authenticated hospital.
 * Enforces strict hospital tenant isolation using req.user.hospitalId.
 */
export async function getHospitalDepartments(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Authenticated user is not assigned to any hospital tenant',
      });
    }

    const { search = '', status = 'ALL', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();

    let whereConditions = ['hd.hospital_id = ?'];
    let queryParams = [hospitalId];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push('(gd.name LIKE ? OR gd.code LIKE ? OR hd.custom_name LIKE ?)');
      queryParams.push(term, term, term);
    }

    if (status && status !== 'ALL') {
      if (status.toUpperCase() === 'ACTIVE') {
        whereConditions.push('hd.is_active = TRUE');
      } else if (status.toUpperCase() === 'INACTIVE') {
        whereConditions.push('hd.is_active = FALSE');
      }
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, queryParams);

    // List query
    const listQuery = `
      SELECT 
        hd.id,
        hd.hospital_id,
        hd.global_department_id,
        gd.code AS global_code,
        gd.name AS global_name,
        hd.custom_name,
        COALESCE(hd.custom_name, gd.name) AS display_name,
        hd.description,
        gd.description AS global_description,
        hd.is_active,
        hd.created_at,
        hd.updated_at,
        CONCAT(u.first_name, ' ', u.last_name) AS creator_name
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN users u ON hd.created_by = u.id
      ${whereClause}
      ORDER BY hd.id DESC
      LIMIT ? OFFSET ?
    `;

    const [departments] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    return res.status(200).json({
      success: true,
      data: {
        departments,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Hospital departments retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Hospital Departments Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve hospital departments',
    });
  }
}

/**
 * GET /api/departments/:id
 * Retrieve single department details for the authenticated hospital tenant.
 */
export async function getHospitalDepartmentById(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;

    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Authenticated user is not assigned to any hospital tenant',
      });
    }

    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        hd.id,
        hd.hospital_id,
        hd.global_department_id,
        gd.code AS global_code,
        gd.name AS global_name,
        hd.custom_name,
        COALESCE(hd.custom_name, gd.name) AS display_name,
        hd.description,
        gd.description AS global_description,
        hd.is_active,
        hd.created_at,
        hd.updated_at,
        CONCAT(u.first_name, ' ', u.last_name) AS creator_name
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN users u ON hd.created_by = u.id
      WHERE hd.id = ? AND hd.hospital_id = ?`,
      [id, hospitalId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital department not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: rows[0],
      message: 'Hospital department details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Hospital Department By ID Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve department details',
    });
  }
}

/**
 * POST /api/departments
 * Assign an existing active global department to the authenticated hospital.
 */
export async function assignHospitalDepartment(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Authenticated user is not assigned to any hospital tenant',
      });
    }

    const {
      globalDepartmentId,
      global_department_id,
      customName,
      custom_name,
      description,
      isActive = true,
      is_active = true,
    } = req.body;

    const deptId = globalDepartmentId || global_department_id;
    if (!deptId) {
      return res.status(400).json({
        success: false,
        message: 'Global department ID is required',
      });
    }

    const pool = getDbPool();

    // Verify global department exists and is active
    const [globalDept] = await pool.query(
      'SELECT id, code, name, is_active FROM global_departments WHERE id = ?',
      [deptId]
    );

    if (globalDept.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specified global department does not exist',
      });
    }

    if (!globalDept[0].is_active) {
      return res.status(400).json({
        success: false,
        message: 'Cannot assign an inactive global department',
      });
    }

    // Prevent duplicate assignment to the same hospital
    const [existing] = await pool.query(
      'SELECT id FROM hospital_departments WHERE hospital_id = ? AND global_department_id = ?',
      [hospitalId, deptId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Department '${globalDept[0].name}' (${globalDept[0].code}) is already assigned to this hospital`,
      });
    }

    const finalCustomName = (customName || custom_name || '')?.trim() || null;
    const finalDescription = (description || '')?.trim() || null;
    const finalIsActive = isActive !== undefined ? Boolean(isActive) : Boolean(is_active);

    const [result] = await pool.query(
      `INSERT INTO hospital_departments (
        hospital_id, global_department_id, custom_name, description, is_active, created_by
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [hospitalId, deptId, finalCustomName, finalDescription, finalIsActive, req.user.id]
    );

    const newDeptId = result.insertId;

    // Log activity
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'ASSIGN_HOSPITAL_DEPARTMENT',
      entityType: 'HOSPITAL_DEPARTMENT',
      entityId: newDeptId,
      details: {
        globalDepartmentId: deptId,
        globalCode: globalDept[0].code,
        customName: finalCustomName,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Fetch newly created record with joins
    const [created] = await pool.query(
      `SELECT 
        hd.id,
        hd.hospital_id,
        hd.global_department_id,
        gd.code AS global_code,
        gd.name AS global_name,
        hd.custom_name,
        COALESCE(hd.custom_name, gd.name) AS display_name,
        hd.description,
        gd.description AS global_description,
        hd.is_active,
        hd.created_at,
        hd.updated_at
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      WHERE hd.id = ?`,
      [newDeptId]
    );

    return res.status(201).json({
      success: true,
      data: created[0],
      message: 'Department assigned to hospital successfully',
    });
  } catch (error) {
    console.error('[Assign Hospital Department Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign department to hospital',
    });
  }
}

/**
 * PUT /api/departments/:id
 * Update hospital-specific department settings (custom_name, description).
 */
export async function updateHospitalDepartment(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;

    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Authenticated user is not assigned to any hospital tenant',
      });
    }

    const { customName, custom_name, description } = req.body;
    const pool = getDbPool();

    // Verify department belongs to this hospital
    const [existing] = await pool.query(
      'SELECT id, custom_name, description FROM hospital_departments WHERE id = ? AND hospital_id = ?',
      [id, hospitalId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital department not found',
      });
    }

    const updatedCustomName =
      customName !== undefined
        ? customName?.trim() || null
        : custom_name !== undefined
        ? custom_name?.trim() || null
        : existing[0].custom_name;

    const updatedDescription =
      description !== undefined ? description?.trim() || null : existing[0].description;

    await pool.query(
      `UPDATE hospital_departments
       SET custom_name = ?, description = ?, updated_at = NOW()
       WHERE id = ? AND hospital_id = ?`,
      [updatedCustomName, updatedDescription, id, hospitalId]
    );

    // Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL_DEPARTMENT',
      entityType: 'HOSPITAL_DEPARTMENT',
      entityId: id,
      details: { customName: updatedCustomName },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updated] = await pool.query(
      `SELECT 
        hd.id,
        hd.hospital_id,
        hd.global_department_id,
        gd.code AS global_code,
        gd.name AS global_name,
        hd.custom_name,
        COALESCE(hd.custom_name, gd.name) AS display_name,
        hd.description,
        gd.description AS global_description,
        hd.is_active,
        hd.created_at,
        hd.updated_at
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      WHERE hd.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: updated[0],
      message: 'Department settings updated successfully',
    });
  } catch (error) {
    console.error('[Update Hospital Department Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update department settings',
    });
  }
}

/**
 * PATCH /api/departments/:id/status
 * Activate or deactivate a hospital department.
 */
export async function updateHospitalDepartmentStatus(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;

    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Authenticated user is not assigned to any hospital tenant',
      });
    }

    const { isActive, is_active } = req.body;
    if (isActive === undefined && is_active === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Field "isActive" (boolean) is required',
      });
    }

    const newActiveState = isActive !== undefined ? Boolean(isActive) : Boolean(is_active);
    const pool = getDbPool();

    // Verify department belongs to this hospital
    const [existing] = await pool.query(
      'SELECT id, is_active FROM hospital_departments WHERE id = ? AND hospital_id = ?',
      [id, hospitalId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital department not found',
      });
    }

    await pool.query(
      'UPDATE hospital_departments SET is_active = ?, updated_at = NOW() WHERE id = ? AND hospital_id = ?',
      [newActiveState, id, hospitalId]
    );

    // Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL_DEPARTMENT_STATUS',
      entityType: 'HOSPITAL_DEPARTMENT',
      entityId: id,
      details: { oldStatus: existing[0].is_active, newStatus: newActiveState },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        isActive: newActiveState,
      },
      message: `Department ${newActiveState ? 'activated' : 'deactivated'} successfully`,
    });
  } catch (error) {
    console.error('[Update Hospital Department Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update department status',
    });
  }
}

