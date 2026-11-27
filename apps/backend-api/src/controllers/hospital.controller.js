import { getDbPool } from '../database/connection.js';
import { hashPassword, validatePassword, generateTemporaryPassword } from '../utils/password.util.js';
import { logActivity } from '../utils/audit.util.js';

// Regex for standard email validation
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * GET /api/hospitals
 * List hospitals with search, filter, and pagination.
 */
export async function getHospitals(req, res) {
  try {
    const { search = '', status = '', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();

    // Base query conditions
    let whereConditions = [];
    let queryParams = [];

    if (search && search.trim()) {
      const searchTerm = `%${search.trim()}%`;
      whereConditions.push('(h.name LIKE ? OR h.code LIKE ?)');
      queryParams.push(searchTerm, searchTerm);
    }

    if (status && status !== 'all') {
      const allowedStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
      if (allowedStatuses.includes(status.toUpperCase())) {
        whereConditions.push('h.status = ?');
        queryParams.push(status.toUpperCase());
      }
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Count total records
    const countQuery = `SELECT COUNT(*) AS total FROM hospitals h ${whereClause}`;
    const [[{ total }]] = await pool.query(countQuery, queryParams);

    // Fetch paginated hospital records with location and active admin details
    const listQuery = `
      SELECT 
        h.id,
        h.code,
        h.name,
        h.registration_number,
        h.contact_email,
        h.contact_phone,
        h.alternate_phone,
        h.address_line1,
        h.address_line2,
        h.city_id,
        h.state_id,
        h.country_id,
        h.postal_code,
        h.status,
        h.created_at,
        h.updated_at,
        c.name AS city_name,
        s.name AS state_name,
        co.name AS country_name,
        u.id AS admin_id,
        CONCAT(u.first_name, ' ', u.last_name) AS admin_name,
        u.email AS admin_email,
        u.phone AS admin_phone
      FROM hospitals h
      LEFT JOIN cities c ON h.city_id = c.id
      LEFT JOIN states s ON h.state_id = s.id
      LEFT JOIN countries co ON h.country_id = co.id
      LEFT JOIN (
        SELECT haa1.hospital_id, haa1.user_id
        FROM hospital_admin_assignments haa1
        INNER JOIN (
          SELECT hospital_id, MAX(id) AS max_id
          FROM hospital_admin_assignments
          WHERE status = 'ACTIVE'
          GROUP BY hospital_id
        ) haa2 ON haa1.id = haa2.max_id
      ) latest_assign ON latest_assign.hospital_id = h.id
      LEFT JOIN users u ON latest_assign.user_id = u.id
      ${whereClause}
      ORDER BY h.id DESC
      LIMIT ? OFFSET ?
    `;

    const [hospitals] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    return res.status(200).json({
      success: true,
      data: {
        hospitals,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Hospitals retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Hospitals Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve hospitals',
    });
  }
}

/**
 * GET /api/hospitals/:id
 * Retrieve full hospital details including assigned admin(s).
 */
export async function getHospitalById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        h.id,
        h.code,
        h.name,
        h.registration_number,
        h.contact_email,
        h.contact_phone,
        h.alternate_phone,
        h.address_line1,
        h.address_line2,
        h.city_id,
        h.state_id,
        h.country_id,
        h.postal_code,
        h.status,
        h.created_at,
        h.updated_at,
        h.created_by,
        h.updated_by,
        c.name AS city_name,
        s.name AS state_name,
        co.name AS country_name,
        CONCAT(creator.first_name, ' ', creator.last_name) AS creator_name
      FROM hospitals h
      LEFT JOIN cities c ON h.city_id = c.id
      LEFT JOIN states s ON h.state_id = s.id
      LEFT JOIN countries co ON h.country_id = co.id
      LEFT JOIN users creator ON h.created_by = creator.id
      WHERE h.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found',
      });
    }

    const hospital = rows[0];

    // Fetch assigned admins
    const [admins] = await pool.query(
      `SELECT 
        haa.id AS assignment_id,
        haa.assigned_at,
        haa.status AS assignment_status,
        u.id AS user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.status AS user_status,
        u.must_change_password,
        u.created_at AS user_created_at
      FROM hospital_admin_assignments haa
      JOIN users u ON haa.user_id = u.id
      WHERE haa.hospital_id = ?
      ORDER BY haa.assigned_at DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...hospital,
        admins,
      },
      message: 'Hospital details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Hospital By ID Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve hospital details',
    });
  }
}

/**
 * POST /api/hospitals
 * Create new hospital with strict validation.
 */
export async function createHospital(req, res) {
  try {
    const {
      name,
      code,
      registration_number,
      contact_email,
      contact_phone,
      alternate_phone,
      address_line1,
      address_line2,
      country_id,
      state_id,
      city_id,
      postal_code,
      status = 'ACTIVE',
    } = req.body;

    // Field validations
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Hospital name is required' });
    }
    if (!code || !code.trim()) {
      return res.status(400).json({ success: false, message: 'Hospital code is required' });
    }
    if (!contact_email || !contact_email.trim()) {
      return res.status(400).json({ success: false, message: 'Contact email is required' });
    }
    if (!EMAIL_REGEX.test(contact_email.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid contact email format' });
    }
    if (!contact_phone || !contact_phone.trim()) {
      return res.status(400).json({ success: false, message: 'Contact phone is required' });
    }
    if (!address_line1 || !address_line1.trim()) {
      return res.status(400).json({ success: false, message: 'Address line 1 is required' });
    }

    const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
    const finalStatus = validStatuses.includes(status?.toUpperCase()) ? status.toUpperCase() : 'ACTIVE';
    const formattedCode = code.trim().toUpperCase();

    const pool = getDbPool();

    // Check unique hospital code
    const [existingCode] = await pool.query('SELECT id FROM hospitals WHERE code = ?', [formattedCode]);
    if (existingCode.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Hospital code '${formattedCode}' already exists`,
      });
    }

    // Check unique registration number if provided
    if (registration_number && registration_number.trim()) {
      const [existingReg] = await pool.query('SELECT id FROM hospitals WHERE registration_number = ?', [
        registration_number.trim(),
      ]);
      if (existingReg.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Hospital registration number '${registration_number.trim()}' already exists`,
        });
      }
    }

    // Insert record
    const [result] = await pool.query(
      `INSERT INTO hospitals (
        code, name, registration_number, contact_email, contact_phone,
        alternate_phone, address_line1, address_line2, city_id, state_id,
        country_id, postal_code, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        formattedCode,
        name.trim(),
        registration_number?.trim() || null,
        contact_email.trim().toLowerCase(),
        contact_phone.trim(),
        alternate_phone?.trim() || null,
        address_line1.trim(),
        address_line2?.trim() || null,
        city_id ? parseInt(city_id, 10) : null,
        state_id ? parseInt(state_id, 10) : null,
        country_id ? parseInt(country_id, 10) : null,
        postal_code?.trim() || null,
        finalStatus,
        req.user.id,
      ]
    );

    const newHospitalId = result.insertId;

    // Audit log
    await logActivity(pool, {
      hospitalId: newHospitalId,
      userId: req.user.id,
      action: 'CREATE_HOSPITAL',
      entityType: 'HOSPITAL',
      entityId: newHospitalId,
      details: { code: formattedCode, name: name.trim() },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Fetch created record
    const [newHospital] = await pool.query('SELECT * FROM hospitals WHERE id = ?', [newHospitalId]);

    return res.status(201).json({
      success: true,
      data: newHospital[0],
      message: 'Hospital created successfully',
    });
  } catch (error) {
    console.error('[Create Hospital Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create hospital',
    });
  }
}

/**
 * PUT /api/hospitals/:id
 * Update hospital details (preserves ID, code, created_at, created_by).
 */
export async function updateHospital(req, res) {
  try {
    const { id } = req.params;
    const {
      name,
      registration_number,
      contact_email,
      contact_phone,
      alternate_phone,
      address_line1,
      address_line2,
      country_id,
      state_id,
      city_id,
      postal_code,
      status,
    } = req.body;

    const pool = getDbPool();

    // Verify hospital exists
    const [existing] = await pool.query('SELECT * FROM hospitals WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found' });
    }

    const current = existing[0];

    // Field validations
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Hospital name is required' });
    }
    if (!contact_email || !contact_email.trim()) {
      return res.status(400).json({ success: false, message: 'Contact email is required' });
    }
    if (!EMAIL_REGEX.test(contact_email.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid contact email format' });
    }
    if (!contact_phone || !contact_phone.trim()) {
      return res.status(400).json({ success: false, message: 'Contact phone is required' });
    }
    if (!address_line1 || !address_line1.trim()) {
      return res.status(400).json({ success: false, message: 'Address line 1 is required' });
    }

    const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
    const finalStatus = validStatuses.includes(status?.toUpperCase())
      ? status.toUpperCase()
      : current.status;

    // Check unique registration number if changed
    if (registration_number && registration_number.trim() !== current.registration_number) {
      const [duplicateReg] = await pool.query(
        'SELECT id FROM hospitals WHERE registration_number = ? AND id != ?',
        [registration_number.trim(), id]
      );
      if (duplicateReg.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Registration number '${registration_number.trim()}' is already used by another hospital`,
        });
      }
    }

    await pool.query(
      `UPDATE hospitals SET
        name = ?,
        registration_number = ?,
        contact_email = ?,
        contact_phone = ?,
        alternate_phone = ?,
        address_line1 = ?,
        address_line2 = ?,
        country_id = ?,
        state_id = ?,
        city_id = ?,
        postal_code = ?,
        status = ?,
        updated_by = ?,
        updated_at = NOW()
      WHERE id = ?`,
      [
        name.trim(),
        registration_number?.trim() || null,
        contact_email.trim().toLowerCase(),
        contact_phone.trim(),
        alternate_phone?.trim() || null,
        address_line1.trim(),
        address_line2?.trim() || null,
        country_id ? parseInt(country_id, 10) : null,
        state_id ? parseInt(state_id, 10) : null,
        city_id ? parseInt(city_id, 10) : null,
        postal_code?.trim() || null,
        finalStatus,
        req.user.id,
        id,
      ]
    );

    // Audit log
    await logActivity(pool, {
      hospitalId: id,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL',
      entityType: 'HOSPITAL',
      entityId: id,
      details: { name: name.trim(), status: finalStatus },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updated] = await pool.query('SELECT * FROM hospitals WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      data: updated[0],
      message: 'Hospital details updated successfully',
    });
  } catch (error) {
    console.error('[Update Hospital Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update hospital details',
    });
  }
}

/**
 * PATCH /api/hospitals/:id/status
 * Update hospital status (ACTIVE, INACTIVE, SUSPENDED).
 */
export async function updateHospitalStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
    if (!status || !validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be ACTIVE, INACTIVE, or SUSPENDED',
      });
    }

    const pool = getDbPool();

    const [existing] = await pool.query('SELECT id, status FROM hospitals WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found' });
    }

    const newStatus = status.toUpperCase();

    await pool.query(
      'UPDATE hospitals SET status = ?, updated_by = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, req.user.id, id]
    );

    await logActivity(pool, {
      hospitalId: id,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL_STATUS',
      entityType: 'HOSPITAL',
      entityId: id,
      details: { oldStatus: existing[0].status, newStatus },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: { id: parseInt(id, 10), status: newStatus },
      message: `Hospital status updated to ${newStatus}`,
    });
  } catch (error) {
    console.error('[Update Hospital Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update hospital status',
    });
  }
}

/**
 * GET /api/hospitals/:id/admins
 * List assigned hospital admins for a hospital.
 */
export async function getHospitalAdmins(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [hosp] = await pool.query('SELECT id, name FROM hospitals WHERE id = ?', [id]);
    if (hosp.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found' });
    }

    const [admins] = await pool.query(
      `SELECT 
        haa.id AS assignment_id,
        haa.assigned_at,
        haa.status AS assignment_status,
        u.id AS user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.status AS user_status,
        u.must_change_password,
        u.created_at AS user_created_at
      FROM hospital_admin_assignments haa
      JOIN users u ON haa.user_id = u.id
      WHERE haa.hospital_id = ?
      ORDER BY haa.assigned_at DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: admins,
      message: 'Hospital admins retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Hospital Admins Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve hospital admins',
    });
  }
}

/**
 * POST /api/hospitals/:id/admins
 * Create and assign a Hospital Admin user for the specified hospital.
 * Returns generated/assigned credentials (including temporary password) for Super Admin display.
 */
export async function assignHospitalAdmin(req, res) {
  try {
    const { id } = req.params;
    const { firstName, first_name, lastName, last_name, email, phone, password } = req.body;

    const fName = (firstName || first_name || '').trim();
    const lName = (lastName || last_name || '').trim();
    const adminEmail = (email || '').trim().toLowerCase();

    if (!fName || !lName) {
      return res.status(400).json({
        success: false,
        message: 'First name and last name are required',
      });
    }

    if (!adminEmail || !EMAIL_REGEX.test(adminEmail)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required',
      });
    }

    const pool = getDbPool();

    // Check hospital exists
    const [hospRows] = await pool.query('SELECT id, name, code FROM hospitals WHERE id = ?', [id]);
    if (hospRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found' });
    }
    const hospital = hospRows[0];

    // Check unique email in users
    const [existingUser] = await pool.query('SELECT id FROM users WHERE email = ?', [adminEmail]);
    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: `A user with email '${adminEmail}' already exists`,
      });
    }

    // Determine temporary password
    let rawPassword = '';
    if (password && password.trim()) {
      const val = validatePassword(password);
      if (!val.valid) {
        return res.status(400).json({ success: false, message: val.error });
      }
      rawPassword = password.trim();
    } else {
      rawPassword = generateTemporaryPassword();
    }

    const passwordHash = await hashPassword(rawPassword);

    // Get role id for HOSPITAL_ADMIN
    const [roleRows] = await pool.query("SELECT id FROM roles WHERE code = 'HOSPITAL_ADMIN'");
    if (roleRows.length === 0) {
      return res.status(500).json({ success: false, message: 'Role HOSPITAL_ADMIN not configured' });
    }
    const roleId = roleRows[0].id;

    // Insert user with must_change_password = TRUE
    const [userResult] = await pool.query(
      `INSERT INTO users (
        hospital_id, role_id, email, password_hash, first_name, last_name,
        phone, status, is_verified, must_change_password, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [
        id,
        roleId,
        adminEmail,
        passwordHash,
        fName,
        lName,
        phone?.trim() || null,
        req.user.id,
      ]
    );

    const newUserId = userResult.insertId;

    // Create assignment record
    const [assignResult] = await pool.query(
      `INSERT INTO hospital_admin_assignments (hospital_id, user_id, status, created_by)
       VALUES (?, ?, 'ACTIVE', ?)`,
      [id, newUserId, req.user.id]
    );

    // Audit log
    await logActivity(pool, {
      hospitalId: id,
      userId: req.user.id,
      action: 'ASSIGN_HOSPITAL_ADMIN',
      entityType: 'USER',
      entityId: newUserId,
      details: { email: adminEmail, hospitalCode: hospital.code },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(201).json({
      success: true,
      data: {
        assignmentId: assignResult.insertId,
        user: {
          id: newUserId,
          first_name: fName,
          last_name: lName,
          email: adminEmail,
          phone: phone?.trim() || null,
          role: 'HOSPITAL_ADMIN',
          hospital_id: parseInt(id, 10),
          hospital_name: hospital.name,
          status: 'ACTIVE',
          must_change_password: true,
        },
        temporaryPassword: rawPassword,
      },
      message: 'Hospital Admin provisioned and assigned successfully',
    });
  } catch (error) {
    console.error('[Assign Hospital Admin Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign hospital admin',
    });
  }
}
