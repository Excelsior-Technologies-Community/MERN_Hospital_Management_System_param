import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';
import { verifyToken } from '../utils/jwt.util.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORAGE_DIR = path.resolve(__dirname, '../../../../storage/uploads/lab-reports');

// Allowed file types for laboratory reports
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

/**
 * Helper to ensure directory exists
 */
async function ensureDirectoryExists(dirPath) {
  try {
    await fs.promises.mkdir(dirPath, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
}

// ============================================================================
// 1. MASTER LABORATORY TESTS (SUPER ADMIN)
// ============================================================================

/**
 * GET /api/laboratory/master-tests
 * Retrieve master laboratory tests catalog (Super Admin & Hospital Admin)
 */
export async function getMasterLabTests(req, res) {
  try {
    const { search, category, status, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = [];
    let params = [];

    if (search && search.trim()) {
      whereConditions.push('(test_code LIKE ? OR test_name LIKE ? OR category LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (category && category !== 'ALL') {
      whereConditions.push('category = ?');
      params.push(category);
    }

    if (status && status !== 'ALL') {
      whereConditions.push('is_active = ?');
      params.push(status === 'ACTIVE' ? 1 : 0);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Count total records
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM global_lab_tests ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    // Fetch paginated results
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [rows] = await pool.query(
      `SELECT * FROM global_lab_tests
       ${whereClause}
       ORDER BY category ASC, test_name ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    // Fetch distinct categories for filtering
    const [categoryRows] = await pool.query(
      'SELECT DISTINCT category FROM global_lab_tests ORDER BY category ASC'
    );

    return res.status(200).json({
      success: true,
      data: {
        masterTests: rows,
        tests: rows,
        categories: categoryRows.map((r) => r.category),
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Master Lab Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve master laboratory tests' });
  }
}

/**
 * POST /api/laboratory/master-tests
 * Create a new global master laboratory test (Super Admin Only)
 */
export async function createMasterLabTest(req, res) {
  try {
    const {
      testCode,
      testName,
      category,
      sampleType,
      normalRange,
      units,
      defaultTurnaroundHours = 24,
      isActive = true,
    } = req.body;

    if (!testCode || !testCode.trim() || !testName || !testName.trim() || !category || !category.trim() || !sampleType || !sampleType.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_REQUIRED_FIELDS',
        message: 'Test code, test name, category, and sample type are required',
      });
    }

    const pool = getDbPool();

    // Check duplicate test code
    const [existing] = await pool.query(
      'SELECT id FROM global_lab_tests WHERE test_code = ?',
      [testCode.trim().toUpperCase()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_TEST_CODE',
        message: `A master laboratory test with code "${testCode.trim().toUpperCase()}" already exists`,
      });
    }

    const [result] = await pool.query(
      `INSERT INTO global_lab_tests
       (test_code, test_name, category, sample_type, normal_range, units, default_turnaround_hours, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        testCode.trim().toUpperCase(),
        testName.trim(),
        category.trim(),
        sampleType.trim(),
        normalRange ? normalRange.trim() : null,
        units ? units.trim() : null,
        parseInt(defaultTurnaroundHours, 10) || 24,
        isActive ? 1 : 0,
      ]
    );

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: 'CREATE_MASTER_LAB_TEST',
      entityType: 'GLOBAL_LAB_TEST',
      entityId: result.insertId,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [createdRows] = await pool.query('SELECT * FROM global_lab_tests WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Master laboratory test created successfully',
      data: createdRows[0],
    });
  } catch (error) {
    console.error('[Create Master Lab Test Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to create master laboratory test' });
  }
}

/**
 * GET /api/laboratory/master-tests/:id
 * Retrieve a single master laboratory test by ID
 */
export async function getMasterLabTestById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query('SELECT * FROM global_lab_tests WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Master laboratory test not found' });
    }

    return res.status(200).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('[Get Master Lab Test By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve master laboratory test' });
  }
}

/**
 * PUT /api/laboratory/master-tests/:id
 * Update an existing master laboratory test (Super Admin Only)
 */
export async function updateMasterLabTest(req, res) {
  try {
    const { id } = req.params;
    const {
      testName,
      category,
      sampleType,
      normalRange,
      units,
      defaultTurnaroundHours,
      isActive,
    } = req.body;

    const pool = getDbPool();
    const [existing] = await pool.query('SELECT * FROM global_lab_tests WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Master laboratory test not found' });
    }

    await pool.query(
      `UPDATE global_lab_tests
       SET test_name = COALESCE(?, test_name),
           category = COALESCE(?, category),
           sample_type = COALESCE(?, sample_type),
           normal_range = ?,
           units = ?,
           default_turnaround_hours = COALESCE(?, default_turnaround_hours),
           is_active = COALESCE(?, is_active),
           updated_at = NOW()
       WHERE id = ?`,
      [
        testName ? testName.trim() : null,
        category ? category.trim() : null,
        sampleType ? sampleType.trim() : null,
        normalRange !== undefined ? (normalRange ? normalRange.trim() : null) : existing[0].normal_range,
        units !== undefined ? (units ? units.trim() : null) : existing[0].units,
        defaultTurnaroundHours !== undefined ? parseInt(defaultTurnaroundHours, 10) : null,
        isActive !== undefined ? (isActive ? 1 : 0) : null,
        id,
      ]
    );

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: 'UPDATE_MASTER_LAB_TEST',
      entityType: 'GLOBAL_LAB_TEST',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updatedRows] = await pool.query('SELECT * FROM global_lab_tests WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Master laboratory test updated successfully',
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('[Update Master Lab Test Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update master laboratory test' });
  }
}

/**
 * PATCH /api/laboratory/master-tests/:id/status
 * Toggle active status of a master laboratory test (Super Admin Only)
 */
export async function toggleMasterLabTestStatus(req, res) {
  try {
    const { id } = req.params;
    const { isActive, status } = req.body;
    const pool = getDbPool();

    const [existing] = await pool.query('SELECT * FROM global_lab_tests WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Master laboratory test not found' });
    }

    let newStatus;
    if (isActive !== undefined) {
      newStatus = isActive ? 1 : 0;
    } else if (status !== undefined) {
      newStatus = status === 'ACTIVE' ? 1 : 0;
    } else {
      newStatus = existing[0].is_active ? 0 : 1;
    }

    await pool.query(
      'UPDATE global_lab_tests SET is_active = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, id]
    );

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: newStatus ? 'ACTIVATE_MASTER_LAB_TEST' : 'DEACTIVATE_MASTER_LAB_TEST',
      entityType: 'GLOBAL_LAB_TEST',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Master laboratory test ${newStatus ? 'activated' : 'deactivated'} successfully`,
      data: { id: parseInt(id, 10), isActive: Boolean(newStatus) },
    });
  } catch (error) {
    console.error('[Toggle Master Lab Test Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to toggle test status' });
  }
}

// ============================================================================
// 2. HOSPITAL LABORATORY TESTS (HOSPITAL ADMIN)
// ============================================================================

/**
 * GET /api/laboratory/hospital-tests
 * Retrieve hospital-assigned laboratory tests with prices and master details
 */
export async function getHospitalLabTests(req, res) {
  try {
    const hospitalId = req.user.hospitalId || req.query.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital identification is required' });
    }

    const { search, departmentId, availableOnly, category, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['hlt.hospital_id = ?'];
    let params = [hospitalId];

    if (search && search.trim()) {
      whereConditions.push('(glt.test_code LIKE ? OR glt.test_name LIKE ? OR glt.category LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (departmentId && departmentId !== 'ALL') {
      whereConditions.push('hlt.hospital_department_id = ?');
      params.push(departmentId);
    }

    if (availableOnly === 'true' || availableOnly === true) {
      whereConditions.push('hlt.is_available = 1 AND glt.is_active = 1');
    }

    if (category && category !== 'ALL') {
      whereConditions.push('glt.category = ?');
      params.push(category);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Count total
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM hospital_lab_tests hlt
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    // Fetch paginated
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [rows] = await pool.query(
      `SELECT 
        hlt.id,
        hlt.hospital_id,
        hlt.master_test_id,
        hlt.hospital_department_id,
        hlt.test_price,
        hlt.is_available,
        hlt.created_at,
        hlt.updated_at,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units,
        glt.default_turnaround_hours,
        glt.is_active AS master_is_active,
        COALESCE(hd.custom_name, gd.name) AS department_name
       FROM hospital_lab_tests hlt
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       JOIN hospital_departments hd ON hlt.hospital_department_id = hd.id
       JOIN global_departments gd ON hd.global_department_id = gd.id
       ${whereClause}
       ORDER BY glt.category ASC, glt.test_name ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        tests: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Hospital Lab Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve hospital laboratory tests' });
  }
}

/**
 * GET /api/laboratory/available-master-tests
 * Retrieve active master tests available for assignment to the authenticated hospital
 */
export async function getAvailableMasterTests(req, res) {
  try {
    const hospitalId = req.user.hospitalId || req.query.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital identification is required' });
    }

    const pool = getDbPool();

    // Query active master tests and flag whether already assigned to this hospital
    const [rows] = await pool.query(
      `SELECT 
        glt.*,
        CASE WHEN hlt.id IS NOT NULL THEN 1 ELSE 0 END AS is_assigned,
        hlt.id AS hospital_lab_test_id,
        hlt.test_price AS assigned_price,
        hlt.is_available AS assigned_is_available
       FROM global_lab_tests glt
       LEFT JOIN hospital_lab_tests hlt ON glt.id = hlt.master_test_id AND hlt.hospital_id = ?
       WHERE glt.is_active = 1
       ORDER BY glt.category ASC, glt.test_name ASC`,
      [hospitalId]
    );

    return res.status(200).json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error('[Get Available Master Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve available master tests' });
  }
}

/**
 * POST /api/laboratory/hospital-tests
 * Assign a master laboratory test to the hospital with custom pricing (Hospital Admin Only)
 */
export async function assignHospitalLabTest(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({ success: false, message: 'Hospital identification is required' });
    }

    const masterTestId = req.body.masterTestId || req.body.masterLabTestId;
    let hospitalDepartmentId = req.body.hospitalDepartmentId || req.body.departmentId;
    const rawPrice = req.body.testPrice !== undefined ? req.body.testPrice : req.body.price;
    const isAvailable = req.body.isAvailable !== undefined ? req.body.isAvailable : true;

    if (!masterTestId || rawPrice === undefined) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Master test ID and test price are required',
      });
    }

    const priceNum = parseFloat(rawPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PRICE',
        message: 'Laboratory test price must be a valid number greater than 0',
      });
    }

    const pool = getDbPool();

    // If hospitalDepartmentId was not provided, default to the first active department
    if (!hospitalDepartmentId) {
      const [deptRows] = await pool.query(
        'SELECT id FROM hospital_departments WHERE hospital_id = ? AND is_active = 1 LIMIT 1',
        [hospitalId]
      );
      if (deptRows.length > 0) {
        hospitalDepartmentId = deptRows[0].id;
      } else {
        return res.status(400).json({
          success: false,
          code: 'MISSING_DEPARTMENT',
          message: 'A hospital department is required for assigning laboratory tests',
        });
      }
    }

    // 1. Verify master test exists and is active
    const [mRows] = await pool.query('SELECT id, test_name, is_active FROM global_lab_tests WHERE id = ?', [masterTestId]);
    if (mRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Master laboratory test not found' });
    }
    if (!mRows[0].is_active) {
      return res.status(400).json({
        success: false,
        code: 'INACTIVE_MASTER_TEST',
        message: 'Cannot assign an inactive master laboratory test',
      });
    }

    // 2. Verify hospital department exists and belongs to this hospital
    const [dRows] = await pool.query(
      'SELECT id, is_active FROM hospital_departments WHERE id = ? AND hospital_id = ?',
      [hospitalDepartmentId, hospitalId]
    );
    if (dRows.length === 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_DEPARTMENT',
        message: 'Selected department does not belong to your hospital',
      });
    }

    // 3. Prevent duplicate assignment
    const [existing] = await pool.query(
      'SELECT id FROM hospital_lab_tests WHERE hospital_id = ? AND master_test_id = ?',
      [hospitalId, masterTestId]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ASSIGNMENT',
        message: `This laboratory test is already assigned to your hospital`,
      });
    }

    // 4. Insert assignment
    const [result] = await pool.query(
      `INSERT INTO hospital_lab_tests
       (hospital_id, master_test_id, hospital_department_id, test_price, is_available)
       VALUES (?, ?, ?, ?, ?)`,
      [hospitalId, masterTestId, hospitalDepartmentId, priceNum, isAvailable ? 1 : 0]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'ASSIGN_HOSPITAL_LAB_TEST',
      entityType: 'HOSPITAL_LAB_TEST',
      entityId: result.insertId,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [createdRows] = await pool.query(
      `SELECT hlt.*, glt.test_code, glt.test_name, glt.category, glt.sample_type
       FROM hospital_lab_tests hlt
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       WHERE hlt.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Laboratory test successfully assigned to hospital',
      data: createdRows[0],
    });
  } catch (error) {
    console.error('[Assign Hospital Lab Test Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to assign laboratory test to hospital' });
  }
}

/**
 * PUT /api/laboratory/hospital-tests/:id
 * Update hospital laboratory test price or department (Hospital Admin Only)
 */
export async function updateHospitalLabTest(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const { isAvailable } = req.body;
    const rawPrice = req.body.testPrice !== undefined ? req.body.testPrice : req.body.price;
    const deptInput = req.body.hospitalDepartmentId !== undefined ? req.body.hospitalDepartmentId : req.body.departmentId;

    const pool = getDbPool();

    // Verify ownership
    const [existing] = await pool.query(
      'SELECT * FROM hospital_lab_tests WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital laboratory test assignment not found' });
    }

    if (existing[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Hospital laboratory test assignment not found in your hospital' });
    }

    let priceNum = existing[0].test_price;
    if (rawPrice !== undefined) {
      priceNum = parseFloat(rawPrice);
      if (isNaN(priceNum) || priceNum <= 0) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_PRICE',
          message: 'Test price must be a valid number greater than 0',
        });
      }
    }

    let deptId = existing[0].hospital_department_id;
    if (deptInput !== undefined) {
      const [dRows] = await pool.query(
        'SELECT id FROM hospital_departments WHERE id = ? AND hospital_id = ?',
        [deptInput, hospitalId]
      );
      if (dRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Invalid department selection for this hospital' });
      }
      deptId = deptInput;
    }

    const avail = isAvailable !== undefined ? (isAvailable ? 1 : 0) : existing[0].is_available;

    await pool.query(
      `UPDATE hospital_lab_tests
       SET test_price = ?,
           hospital_department_id = ?,
           is_available = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [priceNum, deptId, avail, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL_LAB_TEST',
      entityType: 'HOSPITAL_LAB_TEST',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updatedRows] = await pool.query(
      `SELECT hlt.*, glt.test_code, glt.test_name, glt.category
       FROM hospital_lab_tests hlt
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       WHERE hlt.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Hospital laboratory test updated successfully',
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('[Update Hospital Lab Test Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update hospital laboratory test' });
  }
}

/**
 * PATCH /api/laboratory/hospital-tests/:id/status
 * Toggle availability of an assigned test in the hospital
 */
export async function toggleHospitalLabTestStatus(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const { isAvailable } = req.body;

    const pool = getDbPool();
    const [existing] = await pool.query(
      'SELECT * FROM hospital_lab_tests WHERE id = ? AND hospital_id = ?',
      [id, hospitalId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital laboratory test not found in your hospital' });
    }

    const newAvail = isAvailable !== undefined ? (isAvailable ? 1 : 0) : (existing[0].is_available ? 0 : 1);

    await pool.query(
      'UPDATE hospital_lab_tests SET is_available = ?, updated_at = NOW() WHERE id = ?',
      [newAvail, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: newAvail ? 'ENABLE_HOSPITAL_LAB_TEST' : 'DISABLE_HOSPITAL_LAB_TEST',
      entityType: 'HOSPITAL_LAB_TEST',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Hospital laboratory test availability updated to ${newAvail ? 'available' : 'unavailable'}`,
      data: { id: parseInt(id, 10), isAvailable: Boolean(newAvail) },
    });
  } catch (error) {
    console.error('[Toggle Hospital Lab Test Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update test availability' });
  }
}

// ============================================================================
// 3. INVESTIGATION REQUESTS (DOCTOR CONSULTATION)
// ============================================================================

/**
 * GET /api/laboratory/orderable-tests
 * Retrieve active and available tests for doctors in their hospital
 */
export async function getOrderableTests(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital identification is required' });
    }

    const { search } = req.query;
    const pool = getDbPool();

    let whereClause = 'WHERE hlt.hospital_id = ? AND hlt.is_available = 1 AND glt.is_active = 1';
    let params = [hospitalId];

    if (search && search.trim()) {
      whereClause += ' AND (glt.test_code LIKE ? OR glt.test_name LIKE ? OR glt.category LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const [rows] = await pool.query(
      `SELECT 
        hlt.id,
        hlt.test_price,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units,
        glt.default_turnaround_hours,
        COALESCE(hd.custom_name, gd.name) AS department_name
       FROM hospital_lab_tests hlt
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       JOIN hospital_departments hd ON hlt.hospital_department_id = hd.id
       JOIN global_departments gd ON hd.global_department_id = gd.id
       ${whereClause}
       ORDER BY glt.category ASC, glt.test_name ASC`,
      params
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('[Get Orderable Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve orderable tests' });
  }
}

/**
 * POST /api/laboratory/investigations
 * Order investigation tests for an appointment (Assigned Doctor)
 */
export async function orderInvestigationTests(req, res) {
  const pool = getDbPool();
  const connection = await pool.getConnection();

  try {
    const hospitalId = req.user.hospitalId;
    const { appointmentId, testIds } = req.body;

    if (!appointmentId || !testIds || !Array.isArray(testIds) || testIds.length === 0) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Appointment ID and an array of test IDs are required',
      });
    }

    // 1. Fetch appointment details and verify ownership
    const [appRows] = await connection.query(
      `SELECT a.*, dp.id AS doctor_profile_id, dp.user_id AS doctor_user_id
       FROM appointments a
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    if (appRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const appointment = appRows[0];

    // Hospital tenant check
    if (appointment.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    // Doctor check: only assigned doctor or hospital admin can order tests
    if (req.user.role === 'DOCTOR' && appointment.doctor_user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_DOCTOR',
        message: 'Only the assigned doctor can order investigation tests for this appointment',
      });
    }

    await connection.beginTransaction();

    const createdOrders = [];

    for (const testId of testIds) {
      // 2. Validate hospital test
      const [tRows] = await connection.query(
        `SELECT hlt.*, glt.test_name, glt.is_active AS master_is_active
         FROM hospital_lab_tests hlt
         JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
         WHERE hlt.id = ?`,
        [testId]
      );

      if (tRows.length === 0 || tRows[0].hospital_id !== hospitalId) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          code: 'INVALID_TEST',
          message: `Laboratory test ID ${testId} is not available in this hospital`,
        });
      }

      const test = tRows[0];

      if (!test.is_available) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          code: 'TEST_UNAVAILABLE',
          message: `Laboratory test "${test.test_name}" is currently disabled for this hospital`,
        });
      }

      if (!test.master_is_active) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          code: 'INACTIVE_MASTER_TEST',
          message: `Master laboratory test "${test.test_name}" is currently inactive`,
        });
      }

      // 3. Prevent duplicate order for this appointment
      const [dup] = await connection.query(
        `SELECT id FROM patient_lab_tests
         WHERE appointment_id = ? AND hospital_lab_test_id = ?`,
        [appointmentId, testId]
      );

      if (dup.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_TEST_ORDER',
          message: `Laboratory test "${test.test_name}" has already been requested for this appointment`,
        });
      }

      // 4. Insert order
      const [insertResult] = await connection.query(
        `INSERT INTO patient_lab_tests
         (hospital_id, patient_id, doctor_id, appointment_id, hospital_lab_test_id,
          order_date, test_status, payment_status, payment_method, amount_charged)
         VALUES (?, ?, ?, ?, ?, NOW(), 'ORDERED', 'PENDING', 'CASH', ?)`,
        [hospitalId, appointment.patient_id, appointment.doctor_id, appointmentId, testId, test.test_price]
      );

      createdOrders.push({
        id: insertResult.insertId,
        testId: test.id,
        testName: test.test_name,
        price: test.test_price,
      });
    }

    await connection.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'ORDER_INVESTIGATION_TESTS',
      entityType: 'APPOINTMENT',
      entityId: appointmentId,
      details: { count: createdOrders.length, testIds },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(201).json({
      success: true,
      message: `Successfully requested ${createdOrders.length} investigation test(s)`,
      data: createdOrders,
    });
  } catch (error) {
    await connection.rollback();
    console.error('[Order Investigation Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to order investigation tests' });
  } finally {
    connection.release();
  }
}

/**
 * GET /api/laboratory/investigations/appointment/:appointmentId
 * Retrieve investigation tests requested for an appointment
 */
export async function getAppointmentInvestigations(req, res) {
  try {
    const { appointmentId } = req.params;
    const pool = getDbPool();

    // Verify appointment exists
    const [appRows] = await pool.query(
      `SELECT a.id, a.hospital_id, a.patient_id, a.doctor_id,
              p.user_id AS patient_user_id, dp.user_id AS doctor_user_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctor_profiles dp ON a.doctor_id = dp.id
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
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own laboratory investigations' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== app.hospital_id) {
      return res.status(404).json({ success: false, message: 'Appointment not found in your hospital' });
    }

    const [tests] = await pool.query(
      `SELECT 
        plt.id,
        plt.hospital_id,
        plt.patient_id,
        plt.doctor_id,
        plt.appointment_id,
        plt.consultation_id,
        plt.hospital_lab_test_id,
        plt.order_date,
        plt.test_status,
        plt.payment_status,
        plt.payment_method,
        plt.amount_charged,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units,
        lr.id AS report_id,
        lr.result_date,
        lr.conclusion,
        lr.report_file_url,
        lr.file_name,
        lr.is_verified
       FROM patient_lab_tests plt
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       WHERE plt.appointment_id = ?
       ORDER BY plt.id ASC`,
      [appointmentId]
    );

    return res.status(200).json({ success: true, data: tests });
  } catch (error) {
    console.error('[Get Appointment Investigations Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve appointment investigations' });
  }
}

// ============================================================================
// 4. LABORATORY WORKSPACE & ORDERS (STAFF / HOSPITAL ADMIN / DOCTOR)
// ============================================================================

/**
 * GET /api/laboratory/orders
 * Retrieve laboratory test orders for staff workspace
 */
export async function getLabOrders(req, res) {
  try {
    const hospitalId = req.user.hospitalId || req.query.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital identification is required' });
    }

    const { status, paymentStatus, search, date, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['plt.hospital_id = ?'];
    let params = [hospitalId];

    if (status && status !== 'ALL') {
      whereConditions.push('plt.test_status = ?');
      params.push(status);
    }

    if (paymentStatus && paymentStatus !== 'ALL') {
      whereConditions.push('plt.payment_status = ?');
      params.push(paymentStatus);
    }

    if (date && date.trim()) {
      whereConditions.push('DATE(plt.order_date) = ?');
      params.push(date.trim());
    }

    if (search && search.trim()) {
      whereConditions.push(
        '(p.first_name LIKE ? OR p.last_name LIKE ? OR p.uhid LIKE ? OR glt.test_name LIKE ? OR glt.test_code LIKE ? OR a.token_number = ?)'
      );
      const term = `%${search.trim()}%`;
      const tokenNum = parseInt(search.trim(), 10) || 0;
      params.push(term, term, term, term, term, tokenNum);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Count
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM patient_lab_tests plt
       JOIN patients p ON plt.patient_id = p.id
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN appointments a ON plt.appointment_id = a.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    // Fetch paginated
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [rows] = await pool.query(
      `SELECT 
        plt.id,
        plt.hospital_id,
        plt.patient_id,
        plt.doctor_id,
        plt.appointment_id,
        plt.consultation_id,
        plt.hospital_lab_test_id,
        plt.order_date,
        plt.test_status,
        plt.payment_status,
        plt.payment_method,
        plt.amount_charged,
        plt.paid_at,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.phone AS patient_phone,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        a.token_number,
        a.appointment_date,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.default_turnaround_hours,
        lr.id AS report_id,
        lr.file_name AS report_file_name,
        lr.result_date,
        lr.conclusion,
        lr.is_verified
       FROM patient_lab_tests plt
       JOIN patients p ON plt.patient_id = p.id
       JOIN doctor_profiles dp ON plt.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN appointments a ON plt.appointment_id = a.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       ${whereClause}
       ORDER BY plt.order_date DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        orders: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Lab Orders Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve laboratory orders' });
  }
}

/**
 * GET /api/laboratory/orders/:id
 * Retrieve a single laboratory order by ID
 */
export async function getLabOrderById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        plt.*,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.phone AS patient_phone,
        p.user_id AS patient_user_id,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        dp.user_id AS doctor_user_id,
        a.token_number,
        a.appointment_date,
        a.appointment_time,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units,
        glt.default_turnaround_hours,
        lr.id AS report_id,
        lr.conclusion,
        lr.result_date,
        lr.report_file_url,
        lr.file_name,
        lr.is_verified,
        lr.verified_at
       FROM patient_lab_tests plt
       JOIN patients p ON plt.patient_id = p.id
       JOIN doctor_profiles dp ON plt.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       LEFT JOIN appointments a ON plt.appointment_id = a.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       WHERE plt.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Laboratory test order not found' });
    }

    const order = rows[0];

    // Authorization & tenant isolation
    if (req.user.role === 'PATIENT') {
      if (order.patient_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own laboratory orders' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== order.hospital_id) {
      return res.status(404).json({ success: false, message: 'Laboratory order not found in your hospital' });
    }

    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    console.error('[Get Lab Order By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve laboratory order' });
  }
}

/**
 * PATCH /api/laboratory/orders/:id/status
 * Update the processing status of a laboratory test order (Staff / Hospital Admin)
 */
export async function updateLabOrderStatus(req, res) {
  try {
    const { id } = req.params;
    const { testStatus } = req.body;
    const hospitalId = req.user.hospitalId;

    const allowedStatuses = ['ORDERED', 'SAMPLE_COLLECTED', 'PROCESSING', 'CANCELLED'];
    if (!testStatus || !allowedStatuses.includes(testStatus)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_STATUS',
        message: `Status must be one of: ${allowedStatuses.join(', ')}`,
      });
    }

    const pool = getDbPool();

    // Verify order exists and belongs to hospital
    const [existing] = await pool.query(
      'SELECT id, hospital_id, test_status FROM patient_lab_tests WHERE id = ?',
      [id]
    );

    if (existing.length === 0 || existing[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Laboratory order not found in your hospital' });
    }

    if (existing[0].test_status === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        code: 'ALREADY_COMPLETED',
        message: 'Cannot change status of a completed laboratory test',
      });
    }

    await pool.query(
      'UPDATE patient_lab_tests SET test_status = ?, updated_at = NOW() WHERE id = ?',
      [testStatus, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_LAB_TEST_STATUS',
      entityType: 'PATIENT_LAB_TEST',
      entityId: id,
      details: { previousStatus: existing[0].test_status, newStatus: testStatus },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Laboratory test status updated to ${testStatus}`,
      data: { id: parseInt(id, 10), testStatus },
    });
  } catch (error) {
    console.error('[Update Lab Order Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update test status' });
  }
}

/**
 * PATCH /api/laboratory/orders/:id/payment
 * Mark payment status as COMPLETED for a laboratory test order (Staff / Hospital Admin)
 */
export async function updateLabOrderPayment(req, res) {
  try {
    const { id } = req.params;
    const { paymentMethod = 'CASH' } = req.body;
    const hospitalId = req.user.hospitalId;

    const validMethods = ['CASH', 'UPI_GPAY', 'CARD'];
    if (!validMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_METHOD',
        message: `Payment method must be one of: ${validMethods.join(', ')}`,
      });
    }

    const pool = getDbPool();

    const [existing] = await pool.query(
      'SELECT id, hospital_id, payment_status, amount_charged FROM patient_lab_tests WHERE id = ?',
      [id]
    );

    if (existing.length === 0 || existing[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Laboratory order not found in your hospital' });
    }

    await pool.query(
      `UPDATE patient_lab_tests
       SET payment_status = 'COMPLETED',
           payment_method = ?,
           paid_at = NOW(),
           paid_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [paymentMethod, req.user.id, id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'COLLECT_LAB_PAYMENT',
      entityType: 'PATIENT_LAB_TEST',
      entityId: id,
      details: { amount: existing[0].amount_charged, paymentMethod },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: 'Laboratory test payment recorded successfully',
      data: {
        id: parseInt(id, 10),
        paymentStatus: 'COMPLETED',
        paymentMethod,
      },
    });
  } catch (error) {
    console.error('[Update Lab Order Payment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to record laboratory test payment' });
  }
}

// ============================================================================
// 5. REPORT UPLOAD, VIEW, AND DOWNLOAD (STAFF / HOSPITAL ADMIN / PATIENT)
// ============================================================================

/**
 * POST /api/laboratory/reports
 * Upload a laboratory investigation report (Staff / Hospital Admin)
 * Supports both Multipart (req.file) and JSON Base64 (req.body.fileData)
 */
export async function uploadLabReport(req, res) {
  const pool = getDbPool();
  const connection = await pool.getConnection();

  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({ success: false, message: 'Hospital identification is required' });
    }

    // Role check: Only STAFF and HOSPITAL_ADMIN can upload reports
    if (!['STAFF', 'HOSPITAL_ADMIN'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Only authorized hospital staff and administrators can upload laboratory reports',
      });
    }

    const {
      patientLabTestId,
      conclusion,
      sampleCollectedAt,
      fileData, // Base64 data (if JSON upload)
      fileName: bodyFileName,
      mimeType: bodyMimeType,
    } = req.body;

    const testId = patientLabTestId || req.body.testId;
    if (!testId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_TEST_ID',
        message: 'Patient laboratory test ID (patientLabTestId) is required',
      });
    }

    // 1. Verify test order exists and belongs to hospital
    const [testRows] = await connection.query(
      `SELECT plt.*, glt.test_name, glt.test_code
       FROM patient_lab_tests plt
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       WHERE plt.id = ?`,
      [testId]
    );

    if (testRows.length === 0 || testRows[0].hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Laboratory test order not found in your hospital' });
    }

    const testOrder = testRows[0];

    if (testOrder.test_status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        code: 'TEST_CANCELLED',
        message: 'Cannot upload a report for a cancelled laboratory test',
      });
    }

    // 2. Prevent duplicate report upload for the same test order
    const [existingReport] = await connection.query(
      'SELECT id FROM lab_reports WHERE patient_lab_test_id = ?',
      [testId]
    );

    if (existingReport.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_REPORT',
        message: 'A laboratory report has already been uploaded for this test. Duplicate reports are not allowed.',
      });
    }

    // 3. Extract and validate file buffer
    let fileBuffer = null;
    let originalName = '';
    let fileMime = '';
    let fileSize = 0;

    if (req.file) {
      // Multipart upload via Multer
      fileBuffer = req.file.buffer;
      originalName = req.file.originalname;
      fileMime = req.file.mimetype;
      fileSize = req.file.size;
    } else if (fileData) {
      // Base64 upload
      let cleanBase64 = fileData;
      if (fileData.includes(';base64,')) {
        const parts = fileData.split(';base64,');
        const mimeMatch = parts[0].match(/data:(.*)/);
        if (mimeMatch) fileMime = mimeMatch[1];
        cleanBase64 = parts[1];
      } else {
        fileMime = bodyMimeType || 'application/pdf';
      }

      fileBuffer = Buffer.from(cleanBase64, 'base64');
      fileSize = fileBuffer.length;
      originalName = bodyFileName || `lab_report_${testId}.pdf`;
    } else {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FILE',
        message: 'Laboratory report document file is required (PDF, PNG, or JPG)',
      });
    }

    // Validate file size (10MB limit)
    if (fileSize > MAX_FILE_SIZE_BYTES) {
      return res.status(400).json({
        success: false,
        code: 'FILE_TOO_LARGE',
        message: `Report file size (${(fileSize / (1024 * 1024)).toFixed(2)} MB) exceeds the maximum allowed limit of 10 MB`,
      });
    }

    // Validate extension
    const ext = path.extname(originalName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_FILE_TYPE',
        message: `File extension "${ext}" is not permitted. Only PDF, PNG, JPG, and JPEG files are supported`,
      });
    }

    // Validate MIME type
    if (fileMime && !ALLOWED_MIME_TYPES.has(fileMime.toLowerCase())) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_MIME_TYPE',
        message: `MIME type "${fileMime}" is not supported. Please upload a valid PDF or Image report`,
      });
    }

    // 4. Secure File Storage on Disk
    const hospitalDir = path.join(STORAGE_DIR, String(hospitalId));
    await ensureDirectoryExists(hospitalDir);

    const uniqueId = crypto.randomBytes(16).toString('hex');
    const safeBaseName = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const storedFileName = `${Date.now()}_${uniqueId}_${safeBaseName}${ext}`;
    const destinationPath = path.join(hospitalDir, storedFileName);

    await fs.promises.writeFile(destinationPath, fileBuffer);

    // Relative reference URL for authenticated download route
    const reportRelativeUrl = `/api/laboratory/reports/file/${hospitalId}/${storedFileName}`;

    await connection.beginTransaction();

    // 5. Look up technician profile if staff user
    let technicianId = null;
    if (req.user.role === 'STAFF') {
      const [techRows] = await connection.query(
        'SELECT id FROM hospital_staff_profiles WHERE user_id = ? AND hospital_id = ?',
        [req.user.id, hospitalId]
      );
      if (techRows.length > 0) {
        technicianId = techRows[0].id;
      }
    }

    // 6. Insert lab_reports record
    const [reportResult] = await connection.query(
      `INSERT INTO lab_reports
       (patient_lab_test_id, hospital_id, technician_id, sample_collected_at, result_date,
        conclusion, report_file_url, file_name, file_size, mime_type, is_verified, verified_at)
       VALUES (?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, 1, NOW())`,
      [
        testId,
        hospitalId,
        technicianId,
        sampleCollectedAt || null,
        conclusion ? conclusion.trim() : `Diagnostic laboratory test completed for ${testOrder.test_name}`,
        reportRelativeUrl,
        originalName,
        fileSize,
        fileMime || 'application/pdf',
      ]
    );

    // 7. Update patient_lab_tests status to COMPLETED
    await connection.query(
      `UPDATE patient_lab_tests
       SET test_status = 'COMPLETED',
           updated_at = NOW()
       WHERE id = ?`,
      [testId]
    );

    await connection.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPLOAD_LAB_REPORT',
      entityType: 'LAB_REPORT',
      entityId: reportResult.insertId,
      details: { testId, fileName: originalName, fileSize },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(201).json({
      success: true,
      message: 'Laboratory report uploaded and verified successfully',
      data: {
        id: reportResult.insertId,
        reportId: reportResult.insertId,
        patientLabTestId: parseInt(testId, 10),
        testStatus: 'COMPLETED',
        fileName: originalName,
        downloadUrl: `/api/laboratory/reports/${reportResult.insertId}/download`,
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error('[Upload Lab Report Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to upload laboratory report' });
  } finally {
    connection.release();
  }
}

/**
 * GET /api/laboratory/reports/:reportId
 * View report metadata and test details
 */
export async function getLabReportById(req, res) {
  try {
    const { reportId } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        lr.*,
        plt.appointment_id,
        plt.patient_id,
        plt.doctor_id,
        plt.test_status,
        plt.payment_status,
        plt.amount_charged,
        p.uhid AS patient_uhid,
        p.user_id AS patient_user_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        dp.user_id AS doctor_user_id,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units
       FROM lab_reports lr
       JOIN patient_lab_tests plt ON lr.patient_lab_test_id = plt.id
       JOIN patients p ON plt.patient_id = p.id
       JOIN doctor_profiles dp ON plt.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       WHERE lr.id = ?`,
      [reportId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Laboratory report not found' });
    }

    const report = rows[0];

    // Authorization & tenant isolation
    if (req.user.role === 'PATIENT') {
      if (report.patient_user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own laboratory reports' });
      }
    } else if (req.user.hospitalId && req.user.hospitalId !== report.hospital_id) {
      return res.status(403).json({ success: false, message: 'Access denied: Laboratory report belongs to another hospital' });
    }

    return res.status(200).json({
      success: true,
      data: {
        report,
        ...report,
      },
    });
  } catch (error) {
    console.error('[Get Lab Report By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve laboratory report' });
  }
}

/**
 * GET /api/laboratory/reports/:reportId/download
 * Secure authenticated download/view of a laboratory report file
 */
export async function downloadLabReport(req, res) {
  try {
    const { reportId } = req.params;
    const pool = getDbPool();

    // Authenticate user from header OR query token parameter (for browser window/tab downloads)
    let authenticatedUser = req.user;
    if (!authenticatedUser && req.query.token) {
      try {
        const decoded = verifyToken(req.query.token);
        const [uRows] = await pool.query(
          `SELECT u.id, u.hospital_id, r.code AS role
           FROM users u
           JOIN roles r ON u.role_id = r.id
           WHERE u.id = ? AND u.status = 'ACTIVE'`,
          [decoded.userId]
        );
        if (uRows.length > 0) {
          authenticatedUser = {
            id: uRows[0].id,
            hospitalId: uRows[0].hospital_id,
            role: uRows[0].role,
          };
        }
      } catch (err) {
        return res.status(401).json({ success: false, message: 'Invalid or expired download token' });
      }
    }

    if (!authenticatedUser) {
      return res.status(401).json({ success: false, message: 'Authentication required to download laboratory report' });
    }

    const [rows] = await pool.query(
      `SELECT lr.*, p.user_id AS patient_user_id, dp.user_id AS doctor_user_id
       FROM lab_reports lr
       JOIN patient_lab_tests plt ON lr.patient_lab_test_id = plt.id
       JOIN patients p ON plt.patient_id = p.id
       JOIN doctor_profiles dp ON plt.doctor_id = dp.id
       WHERE lr.id = ?`,
      [reportId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Laboratory report not found' });
    }

    const report = rows[0];

    // Authorization & tenant isolation
    if (authenticatedUser.role === 'PATIENT') {
      if (report.patient_user_id !== authenticatedUser.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only access your own laboratory reports' });
      }
    } else if (authenticatedUser.hospitalId && authenticatedUser.hospitalId !== report.hospital_id) {
      return res.status(403).json({ success: false, message: 'Access denied: Laboratory report belongs to another hospital' });
    }

    // Resolve file path on disk
    const storedFileName = path.basename(report.report_file_url);
    const filePath = path.join(STORAGE_DIR, String(report.hospital_id), storedFileName);

    try {
      await fs.promises.access(filePath, fs.constants.R_OK);
    } catch (e) {
      return res.status(404).json({ success: false, message: 'Report file is not available on server storage' });
    }

    const downloadFileName = report.file_name || `Lab_Report_${reportId}.pdf`;
    const mimeType = report.mime_type || 'application/pdf';

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${downloadFileName}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (error) {
    console.error('[Download Lab Report Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to download laboratory report' });
  }
}

// ============================================================================
// 6. PATIENT PORTAL LABORATORY ENDPOINTS
// ============================================================================

/**
 * GET /api/laboratory/patient/my-tests
 * Retrieve all requested laboratory tests and reports for logged-in patient
 */
export async function getMyLabTests(req, res) {
  try {
    const pool = getDbPool();

    // Verify patient profile
    const [pRows] = await pool.query(
      'SELECT id, hospital_id FROM patients WHERE user_id = ?',
      [req.user.id]
    );

    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found for authenticated account' });
    }

    const patient = pRows[0];

    const [tests] = await pool.query(
      `SELECT 
        plt.id,
        plt.order_date,
        plt.test_status,
        plt.payment_status,
        plt.payment_method,
        plt.amount_charged,
        plt.paid_at,
        glt.test_code,
        glt.test_name,
        glt.category,
        glt.sample_type,
        glt.normal_range,
        glt.units,
        glt.default_turnaround_hours,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        a.token_number,
        a.appointment_date,
        lr.id AS report_id,
        lr.result_date,
        lr.conclusion,
        lr.file_name AS report_file_name,
        lr.is_verified
       FROM patient_lab_tests plt
       JOIN hospital_lab_tests hlt ON plt.hospital_lab_test_id = hlt.id
       JOIN global_lab_tests glt ON hlt.master_test_id = glt.id
       JOIN doctor_profiles dp ON plt.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN appointments a ON plt.appointment_id = a.id
       LEFT JOIN lab_reports lr ON plt.id = lr.patient_lab_test_id
       WHERE plt.patient_id = ?
       ORDER BY plt.order_date DESC`,
      [patient.id]
    );

    return res.status(200).json({
      success: true,
      data: {
        labTests: tests,
        tests: tests,
      },
    });
  } catch (error) {
    console.error('[Get My Lab Tests Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve your laboratory tests' });
  }
}
