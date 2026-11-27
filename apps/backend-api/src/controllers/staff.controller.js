import { getDbPool } from '../database/connection.js';
import { hashPassword, validatePassword, generateTemporaryPassword } from '../utils/password.util.js';
import { logActivity } from '../utils/audit.util.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_STAFF_TYPES = [
  'RECEPTIONIST',
  'PHARMACIST',
  'LAB_TECHNICIAN',
  'NURSE',
  'ACCOUNTANT',
  'OTHER',
];

const STAFF_TYPE_OPTIONS = [
  { value: 'RECEPTIONIST', label: 'Receptionist / Front Desk' },
  { value: 'PHARMACIST', label: 'Pharmacist' },
  { value: 'LAB_TECHNICIAN', label: 'Laboratory Technician' },
  { value: 'NURSE', label: 'Staff Nurse / Nursing' },
  { value: 'ACCOUNTANT', label: 'Accountant / Billing Executive' },
  { value: 'OTHER', label: 'Other Operational Staff' },
];

/**
 * Helper to infer staff type from global designation code
 */
function inferStaffTypeFromDesignationCode(code) {
  if (!code) return 'OTHER';
  const c = code.toUpperCase();
  if (c.includes('NURSE')) return 'NURSE';
  if (c.includes('PHARMACIST')) return 'PHARMACIST';
  if (c.includes('LAB') || c.includes('TECH')) return 'LAB_TECHNICIAN';
  if (c.includes('FRONT') || c.includes('RECEPT')) return 'RECEPTIONIST';
  if (c.includes('BILLING') || c.includes('ACCOUNT')) return 'ACCOUNTANT';
  return 'OTHER';
}

/**
 * Helper to ensure hospital designation exists for (hospital_id, hospital_department_id, global_designation_id).
 */
async function ensureHospitalDesignation(conn, hospitalId, departmentId, globalDesignationId) {
  if (!globalDesignationId) return null;

  // Check if hospital designation already exists for this hospital, dept and global designation
  const [existing] = await conn.query(
    `SELECT id FROM hospital_designations 
     WHERE hospital_id = ? AND hospital_department_id = ? AND global_designation_id = ?`,
    [hospitalId, departmentId, globalDesignationId]
  );

  if (existing.length > 0) {
    return existing[0].id;
  }

  // Get global designation title and description
  const [globalRow] = await conn.query(
    'SELECT title, description FROM global_designations WHERE id = ?',
    [globalDesignationId]
  );

  if (globalRow.length === 0) return null;

  // Check if a designation with identical title exists for this department (to avoid unique constraint clash)
  const [existingByTitle] = await conn.query(
    `SELECT id FROM hospital_designations 
     WHERE hospital_id = ? AND hospital_department_id = ? AND title = ?`,
    [hospitalId, departmentId, globalRow[0].title]
  );

  if (existingByTitle.length > 0) {
    return existingByTitle[0].id;
  }

  const [insertResult] = await conn.query(
    `INSERT INTO hospital_designations 
      (hospital_id, hospital_department_id, global_designation_id, title, description, is_active)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [hospitalId, departmentId, globalDesignationId, globalRow[0].title, globalRow[0].description]
  );

  return insertResult.insertId;
}

/**
 * GET /api/staff/meta
 * Retrieve active hospital departments, designations, and staff type options.
 */
export async function getStaffFormOptions(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'User is not assigned to any hospital tenant',
      });
    }

    const pool = getDbPool();

    // 1. Fetch active departments belonging to this hospital
    const [departments] = await pool.query(
      `SELECT 
        hd.id,
        hd.hospital_id,
        hd.global_department_id,
        COALESCE(hd.custom_name, gd.name) AS name,
        gd.code,
        hd.custom_name,
        gd.name AS global_name
      FROM hospital_departments hd
      JOIN global_departments gd ON hd.global_department_id = gd.id
      WHERE hd.hospital_id = ? AND hd.is_active = TRUE
      ORDER BY COALESCE(hd.custom_name, gd.name) ASC`,
      [hospitalId]
    );

    // 2. Fetch staff-applicable designations from Global Designation Master
    const [designations] = await pool.query(
      `SELECT id, code, title, description
       FROM global_designations
       WHERE is_active = TRUE
         AND code NOT IN ('CMO', 'SR_CONSULTANT', 'CONSULTANT', 'RESIDENT_DOCTOR')
       ORDER BY id ASC`
    );

    return res.status(200).json({
      success: true,
      data: {
        departments,
        designations,
        staffTypes: STAFF_TYPE_OPTIONS,
      },
      message: 'Staff form options retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Staff Form Options Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve staff form options',
    });
  }
}

/**
 * GET /api/staff
 * List staff members belonging to the authenticated hospital with search, filters, and pagination.
 */
export async function getStaff(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'User is not assigned to any hospital tenant',
      });
    }

    const {
      search = '',
      departmentId = '',
      designationId = '',
      staffType = '',
      status = 'ALL',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();

    let whereConditions = ['hsp.hospital_id = ?'];
    let queryParams = [hospitalId];

    // Search by staff name, email, employee code, or phone
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push(
        '(u.first_name LIKE ? OR u.last_name LIKE ? OR CONCAT(u.first_name, " ", u.last_name) LIKE ? OR u.email LIKE ? OR hsp.employee_code LIKE ? OR u.phone LIKE ?)'
      );
      queryParams.push(term, term, term, term, term, term);
    }

    // Filter by department
    if (departmentId && departmentId !== 'ALL') {
      whereConditions.push('hsp.hospital_department_id = ?');
      queryParams.push(parseInt(departmentId, 10));
    }

    // Filter by staff type
    if (staffType && staffType !== 'ALL') {
      whereConditions.push('hsp.staff_type = ?');
      queryParams.push(staffType.toUpperCase());
    }

    // Filter by designation
    if (designationId && designationId !== 'ALL') {
      whereConditions.push('(hsp.designation_id = ? OR hdes.global_designation_id = ?)');
      queryParams.push(parseInt(designationId, 10), parseInt(designationId, 10));
    }

    // Filter by account status (ACTIVE, INACTIVE)
    if (status && status !== 'ALL') {
      whereConditions.push('u.status = ?');
      queryParams.push(status.toUpperCase());
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count query
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM hospital_staff_profiles hsp
      JOIN users u ON hsp.user_id = u.id
      JOIN hospital_departments hd ON hsp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON hsp.designation_id = hdes.id
      ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, queryParams);

    // List query
    const listQuery = `
      SELECT 
        hsp.id,
        hsp.user_id,
        hsp.hospital_id,
        hsp.hospital_department_id,
        hsp.designation_id,
        hsp.staff_type,
        hsp.employee_code,
        COALESCE(hsp.phone, u.phone) AS phone,
        hsp.created_at,
        hsp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title,
        gdes.code AS designation_code,
        hdes.global_designation_id
      FROM hospital_staff_profiles hsp
      JOIN users u ON hsp.user_id = u.id
      JOIN hospital_departments hd ON hsp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON hsp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      ${whereClause}
      ORDER BY hsp.id DESC
      LIMIT ? OFFSET ?
    `;

    const [staffMembers] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    const formattedStaff = staffMembers.map((s) => ({
      ...s,
      must_change_password: Boolean(s.must_change_password),
    }));

    return res.status(200).json({
      success: true,
      data: {
        staff: formattedStaff,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Staff members retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Staff Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve staff members',
    });
  }
}

/**
 * GET /api/staff/:id
 * Retrieve complete staff details by staff profile ID.
 */
export async function getStaffById(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;

    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'User is not assigned to any hospital tenant',
      });
    }

    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        hsp.id,
        hsp.user_id,
        hsp.hospital_id,
        hsp.hospital_department_id,
        hsp.designation_id,
        hsp.staff_type,
        hsp.employee_code,
        COALESCE(hsp.phone, u.phone) AS phone,
        hsp.created_at,
        hsp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title,
        gdes.code AS designation_code,
        hdes.global_designation_id,
        CONCAT(creator.first_name, ' ', creator.last_name) AS creator_name
      FROM hospital_staff_profiles hsp
      JOIN users u ON hsp.user_id = u.id
      JOIN hospital_departments hd ON hsp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON hsp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      LEFT JOIN users creator ON u.created_by = creator.id
      WHERE hsp.id = ? AND hsp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found in this hospital',
      });
    }

    const staffMember = {
      ...rows[0],
      must_change_password: Boolean(rows[0].must_change_password),
    };

    return res.status(200).json({
      success: true,
      data: staffMember,
      message: 'Staff details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Staff By ID Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve staff details',
    });
  }
}

/**
 * POST /api/staff
 * Create a staff account and profile for the authenticated hospital.
 */
export async function createStaff(req, res) {
  const hospitalId = req.user.hospitalId;
  if (!hospitalId) {
    return res.status(403).json({
      success: false,
      message: 'User is not assigned to any hospital tenant',
    });
  }

  const {
    firstName,
    first_name,
    lastName,
    last_name,
    email,
    phone,
    password,
    departmentId,
    hospital_department_id,
    designationId,
    global_designation_id,
    staffType,
    staff_type,
    employeeCode,
    employee_code,
  } = req.body;

  const fName = (firstName || first_name || '').trim();
  const lName = (lastName || last_name || '').trim();
  const staffEmail = (email || '').trim().toLowerCase();
  const deptId = parseInt(departmentId || hospital_department_id, 10);
  const globalDesigId = designationId || global_designation_id ? parseInt(designationId || global_designation_id, 10) : null;
  let code = (employeeCode || employee_code || '').trim().toUpperCase();
  let type = (staffType || staff_type || '').trim().toUpperCase();

  // Basic Validation
  if (!fName || !lName) {
    return res.status(400).json({ success: false, message: 'Staff first name and last name are required' });
  }
  if (!staffEmail || !EMAIL_REGEX.test(staffEmail)) {
    return res.status(400).json({ success: false, message: 'A valid email address is required' });
  }
  if (!deptId) {
    return res.status(400).json({ success: false, message: 'Hospital department is required' });
  }

  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Verify department belongs to this hospital and is active
    const [deptRows] = await conn.query(
      `SELECT hd.id, hd.is_active, COALESCE(hd.custom_name, gd.name) AS dept_name
       FROM hospital_departments hd
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hd.id = ? AND hd.hospital_id = ?`,
      [deptId, hospitalId]
    );

    if (deptRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Invalid department: Selected department does not belong to this hospital',
      });
    }

    if (!deptRows[0].is_active) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Department '${deptRows[0].dept_name}' is currently inactive. Cannot assign staff to inactive departments.`,
      });
    }

    // 2. Validate designation if provided
    let designationCode = null;
    if (globalDesigId) {
      const [desigRows] = await conn.query(
        'SELECT id, code, is_active FROM global_designations WHERE id = ?',
        [globalDesigId]
      );
      if (desigRows.length === 0 || !desigRows[0].is_active) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'Invalid designation: Selected designation is inactive or does not exist',
        });
      }
      designationCode = desigRows[0].code;
    }

    // 3. Resolve staffType (validate or infer)
    if (type) {
      if (!VALID_STAFF_TYPES.includes(type)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Invalid staff type '${type}'. Allowed types: ${VALID_STAFF_TYPES.join(', ')}`,
        });
      }
    } else {
      type = inferStaffTypeFromDesignationCode(designationCode);
    }

    // 4. Resolve employeeCode
    if (!code) {
      // Auto-generate employee code: STF-<random 6 digits>
      code = `STF-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    // Check duplicate employee code within this hospital
    const [existingCode] = await conn.query(
      'SELECT id FROM hospital_staff_profiles WHERE hospital_id = ? AND employee_code = ?',
      [hospitalId, code]
    );
    if (existingCode.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Employee code '${code}' is already registered with another staff member in this hospital`,
      });
    }

    // 5. Check duplicate email in users
    const [existingEmail] = await conn.query('SELECT id FROM users WHERE email = ?', [staffEmail]);
    if (existingEmail.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `A user account with email '${staffEmail}' already exists`,
      });
    }

    // 6. Handle password provisioning
    let rawPassword = '';
    if (password && password.trim()) {
      const pVal = validatePassword(password.trim());
      if (!pVal.valid) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Password requirement failed: ${pVal.message}`,
        });
      }
      rawPassword = password.trim();
    } else {
      rawPassword = generateTemporaryPassword(10);
    }

    const hashedPassword = await hashPassword(rawPassword);

    // 7. Look up STAFF role_id
    const [roleRows] = await conn.query("SELECT id FROM roles WHERE code = 'STAFF'");
    if (roleRows.length === 0) {
      await conn.rollback();
      return res.status(500).json({
        success: false,
        message: 'System role STAFF is not configured',
      });
    }
    const staffRoleId = roleRows[0].id;

    // 8. Insert user record
    const [userResult] = await conn.query(
      `INSERT INTO users 
        (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [hospitalId, staffRoleId, staffEmail, hashedPassword, fName, lName, phone?.trim() || null, req.user.id]
    );

    const newUserId = userResult.insertId;

    // 9. Map or ensure hospital designation
    const hospitalDesigId = await ensureHospitalDesignation(conn, hospitalId, deptId, globalDesigId);

    // 10. Insert hospital_staff_profiles record
    const [staffResult] = await conn.query(
      `INSERT INTO hospital_staff_profiles 
        (user_id, hospital_id, hospital_department_id, designation_id, staff_type, employee_code, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        newUserId,
        hospitalId,
        deptId,
        hospitalDesigId,
        type,
        code,
        phone?.trim() || null,
      ]
    );

    const newStaffProfileId = staffResult.insertId;

    await conn.commit();

    // 11. Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'CREATE_STAFF',
      entityType: 'STAFF',
      entityId: newStaffProfileId,
      details: {
        staffId: newStaffProfileId,
        userId: newUserId,
        email: staffEmail,
        employeeCode: code,
        staffType: type,
        departmentId: deptId,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 12. Fetch created record
    const [createdRows] = await pool.query(
      `SELECT 
        hsp.id,
        hsp.user_id,
        hsp.hospital_id,
        hsp.hospital_department_id,
        hsp.designation_id,
        hsp.staff_type,
        hsp.employee_code,
        COALESCE(hsp.phone, u.phone) AS phone,
        hsp.created_at,
        hsp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title
      FROM hospital_staff_profiles hsp
      JOIN users u ON hsp.user_id = u.id
      JOIN hospital_departments hd ON hsp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON hsp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      WHERE hsp.id = ?`,
      [newStaffProfileId]
    );

    const createdStaff = createdRows[0];
    if (createdStaff) {
      createdStaff.must_change_password = Boolean(createdStaff.must_change_password);
    }

    return res.status(201).json({
      success: true,
      data: {
        staff: createdStaff,
        temporaryPassword: rawPassword,
      },
      message: 'Staff account and profile created successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Create Staff Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create staff account',
    });
  } finally {
    conn.release();
  }
}

/**
 * PUT /api/staff/:id
 * Update staff profile and employment details.
 */
export async function updateStaff(req, res) {
  const { id } = req.params;
  const hospitalId = req.user.hospitalId;

  if (!hospitalId) {
    return res.status(403).json({
      success: false,
      message: 'User is not assigned to any hospital tenant',
    });
  }

  const {
    firstName,
    first_name,
    lastName,
    last_name,
    phone,
    departmentId,
    hospital_department_id,
    designationId,
    global_designation_id,
    staffType,
    staff_type,
    employeeCode,
    employee_code,
    status,
  } = req.body;

  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Fetch current staff record
    const [staffRows] = await conn.query(
      `SELECT hsp.id, hsp.user_id, hsp.hospital_department_id, hsp.designation_id, hsp.staff_type, hsp.employee_code, hsp.phone, u.status AS account_status
       FROM hospital_staff_profiles hsp
       JOIN users u ON hsp.user_id = u.id
       WHERE hsp.id = ? AND hsp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (staffRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'Staff member not found in this hospital',
      });
    }

    const currentStaff = staffRows[0];

    // 2. Validate department if changed
    const targetDeptId = parseInt(departmentId || hospital_department_id || currentStaff.hospital_department_id, 10);
    const [deptRows] = await conn.query(
      `SELECT hd.id, hd.is_active, COALESCE(hd.custom_name, gd.name) AS dept_name
       FROM hospital_departments hd
       JOIN global_departments gd ON hd.global_department_id = gd.id
       WHERE hd.id = ? AND hd.hospital_id = ?`,
      [targetDeptId, hospitalId]
    );

    if (deptRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Invalid department: Selected department does not belong to this hospital',
      });
    }

    if (!deptRows[0].is_active) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Department '${deptRows[0].dept_name}' is currently inactive.`,
      });
    }

    // 3. Validate employee code uniqueness if changed
    const targetCode = (employeeCode || employee_code || currentStaff.employee_code).trim().toUpperCase();
    if (targetCode !== currentStaff.employee_code) {
      const [existingCode] = await conn.query(
        'SELECT id FROM hospital_staff_profiles WHERE hospital_id = ? AND employee_code = ? AND id != ?',
        [hospitalId, targetCode, id]
      );
      if (existingCode.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          message: `Employee code '${targetCode}' is already registered with another staff member`,
        });
      }
    }

    // 4. Validate staff type if changed
    const targetType = (staffType || staff_type || currentStaff.staff_type).trim().toUpperCase();
    if (!VALID_STAFF_TYPES.includes(targetType)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid staff type '${targetType}'. Allowed types: ${VALID_STAFF_TYPES.join(', ')}`,
      });
    }

    // 5. Designation update
    const targetGlobalDesigId = designationId !== undefined || global_designation_id !== undefined
      ? (designationId || global_designation_id ? parseInt(designationId || global_designation_id, 10) : null)
      : undefined;

    let updatedDesigId = currentStaff.designation_id;
    if (targetGlobalDesigId !== undefined) {
      if (targetGlobalDesigId === null) {
        updatedDesigId = null;
      } else {
        const [desigRows] = await conn.query(
          'SELECT id, is_active FROM global_designations WHERE id = ?',
          [targetGlobalDesigId]
        );
        if (desigRows.length === 0 || !desigRows[0].is_active) {
          await conn.rollback();
          return res.status(400).json({
            success: false,
            message: 'Invalid designation: Selected designation is inactive or does not exist',
          });
        }
        updatedDesigId = await ensureHospitalDesignation(conn, hospitalId, targetDeptId, targetGlobalDesigId);
      }
    }

    // 6. Update user profile
    const updatedFirstName = (firstName || first_name !== undefined ? (firstName || first_name).trim() : null);
    const updatedLastName = (lastName || last_name !== undefined ? (lastName || last_name).trim() : null);
    const updatedPhone = phone !== undefined ? (phone?.trim() || null) : undefined;
    const targetStatus = status ? status.toUpperCase() : currentStaff.account_status;

    let userUpdates = ['updated_at = NOW()', 'updated_by = ?'];
    let userParams = [req.user.id];

    if (updatedFirstName) {
      userUpdates.push('first_name = ?');
      userParams.push(updatedFirstName);
    }
    if (updatedLastName) {
      userUpdates.push('last_name = ?');
      userParams.push(updatedLastName);
    }
    if (updatedPhone !== undefined) {
      userUpdates.push('phone = ?');
      userParams.push(updatedPhone);
    }
    if (['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(targetStatus)) {
      userUpdates.push('status = ?');
      userParams.push(targetStatus);
    }

    userParams.push(currentStaff.user_id);
    await conn.query(`UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`, userParams);

    // 7. Update hospital_staff_profiles
    await conn.query(
      `UPDATE hospital_staff_profiles SET
        hospital_department_id = ?,
        designation_id = ?,
        staff_type = ?,
        employee_code = ?,
        phone = ?,
        updated_at = NOW()
       WHERE id = ? AND hospital_id = ?`,
      [
        targetDeptId,
        updatedDesigId,
        targetType,
        targetCode,
        updatedPhone !== undefined ? updatedPhone : currentStaff.phone,
        id,
        hospitalId,
      ]
    );

    await conn.commit();

    // 8. Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_STAFF',
      entityType: 'STAFF',
      entityId: id,
      details: {
        departmentId: targetDeptId,
        staffType: targetType,
        employeeCode: targetCode,
        accountStatus: targetStatus,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 9. Fetch updated record
    const [updatedRows] = await pool.query(
      `SELECT 
        hsp.id,
        hsp.user_id,
        hsp.hospital_id,
        hsp.hospital_department_id,
        hsp.designation_id,
        hsp.staff_type,
        hsp.employee_code,
        COALESCE(hsp.phone, u.phone) AS phone,
        hsp.created_at,
        hsp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title
      FROM hospital_staff_profiles hsp
      JOIN users u ON hsp.user_id = u.id
      JOIN hospital_departments hd ON hsp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON hsp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      WHERE hsp.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: updatedRows[0],
      message: 'Staff profile updated successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Update Staff Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update staff profile',
    });
  } finally {
    conn.release();
  }
}

/**
 * PATCH /api/staff/:id/status
 * Activate or deactivate a staff account.
 */
export async function updateStaffStatus(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;

    if (!hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'User is not assigned to any hospital tenant',
      });
    }

    const { status, isActive } = req.body;

    const pool = getDbPool();

    // Verify staff belongs to this hospital
    const [staffRows] = await pool.query(
      `SELECT hsp.id, hsp.user_id, u.status AS account_status
       FROM hospital_staff_profiles hsp
       JOIN users u ON hsp.user_id = u.id
       WHERE hsp.id = ? AND hsp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (staffRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found in this hospital',
      });
    }

    const currentStaff = staffRows[0];

    // Determine target state
    let targetAccountStatus = 'ACTIVE';

    if (isActive !== undefined) {
      targetAccountStatus = isActive ? 'ACTIVE' : 'INACTIVE';
    } else if (status) {
      targetAccountStatus = status.toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
    }

    // Update users table status
    await pool.query('UPDATE users SET status = ?, updated_at = NOW() WHERE id = ?', [
      targetAccountStatus,
      currentStaff.user_id,
    ]);

    // Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_STAFF_STATUS',
      entityType: 'STAFF',
      entityId: id,
      details: {
        oldAccountStatus: currentStaff.account_status,
        newAccountStatus: targetAccountStatus,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        accountStatus: targetAccountStatus,
        isActive: targetAccountStatus === 'ACTIVE',
      },
      message: `Staff account ${targetAccountStatus === 'ACTIVE' ? 'activated' : 'deactivated'} successfully`,
    });
  } catch (error) {
    console.error('[Update Staff Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update staff status',
    });
  }
}

