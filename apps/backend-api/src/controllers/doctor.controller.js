import { getDbPool } from '../database/connection.js';
import { hashPassword, validatePassword, generateTemporaryPassword } from '../utils/password.util.js';
import { logActivity } from '../utils/audit.util.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * GET /api/doctors/meta
 * Retrieve active hospital departments and clinical designations for the doctor form.
 */
export async function getDoctorFormOptions(req, res) {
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

    // 2. Fetch relevant clinical doctor designations from Global Designation Master
    const [designations] = await pool.query(
      `SELECT id, code, title, description
       FROM global_designations
       WHERE is_active = TRUE
         AND code IN ('CMO', 'SR_CONSULTANT', 'CONSULTANT', 'RESIDENT_DOCTOR')
       ORDER BY id ASC`
    );

    return res.status(200).json({
      success: true,
      data: {
        departments,
        designations,
      },
      message: 'Form options retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Doctor Form Options Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve doctor form options',
    });
  }
}

/**
 * GET /api/doctors
 * List doctors belonging to the authenticated hospital with search, filters, and pagination.
 */
export async function getDoctors(req, res) {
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
      status = 'ALL',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();

    let whereConditions = ['dp.hospital_id = ?'];
    let queryParams = [hospitalId];

    // Search by doctor name, email, medical license number, or specialization
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push(
        '(u.first_name LIKE ? OR u.last_name LIKE ? OR CONCAT(u.first_name, " ", u.last_name) LIKE ? OR u.email LIKE ? OR dp.medical_license_number LIKE ? OR dp.specialization LIKE ?)'
      );
      queryParams.push(term, term, term, term, term, term);
    }

    // Filter by department
    if (departmentId && departmentId !== 'ALL') {
      whereConditions.push('dp.hospital_department_id = ?');
      queryParams.push(parseInt(departmentId, 10));
    }

    // Filter by account status (ACTIVE, INACTIVE) or clinical status
    if (status && status !== 'ALL') {
      const upperStatus = status.toUpperCase();
      if (['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(upperStatus)) {
        whereConditions.push('u.status = ?');
        queryParams.push(upperStatus);
      } else if (['AVAILABLE', 'ON_LEAVE', 'BUSY'].includes(upperStatus)) {
        whereConditions.push('dp.status = ?');
        queryParams.push(upperStatus);
      }
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count query
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, queryParams);

    // List query
    const listQuery = `
      SELECT 
        dp.id,
        dp.user_id,
        dp.hospital_id,
        dp.hospital_department_id,
        dp.designation_id,
        dp.medical_license_number,
        dp.specialization,
        dp.qualification,
        dp.experience_years,
        dp.consultation_fee,
        dp.bio,
        dp.status AS availability_status,
        dp.created_at,
        dp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.phone,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title,
        gdes.code AS designation_code
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON dp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      ${whereClause}
      ORDER BY dp.id DESC
      LIMIT ? OFFSET ?
    `;

    const [doctors] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    const formattedDoctors = doctors.map((d) => ({
      ...d,
      must_change_password: Boolean(d.must_change_password),
    }));

    return res.status(200).json({
      success: true,
      data: {
        doctors: formattedDoctors,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Doctors retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Doctors Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve doctors',
    });
  }
}

/**
 * GET /api/doctors/:id
 * Retrieve complete doctor details by doctor profile ID.
 */
export async function getDoctorById(req, res) {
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
        dp.id,
        dp.user_id,
        dp.hospital_id,
        dp.hospital_department_id,
        dp.designation_id,
        dp.medical_license_number,
        dp.specialization,
        dp.qualification,
        dp.experience_years,
        dp.consultation_fee,
        dp.bio,
        dp.status AS availability_status,
        dp.created_at,
        dp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.phone,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title,
        gdes.code AS designation_code,
        hdes.global_designation_id,
        CONCAT(creator.first_name, ' ', creator.last_name) AS creator_name
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON dp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      LEFT JOIN users creator ON u.created_by = creator.id
      WHERE dp.id = ? AND dp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found in this hospital',
      });
    }

    const doctor = {
      ...rows[0],
      must_change_password: Boolean(rows[0].must_change_password),
    };

    return res.status(200).json({
      success: true,
      data: doctor,
      message: 'Doctor details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Doctor By ID Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve doctor details',
    });
  }
}

/**
 * Helper to ensure hospital designation exists for (hospital_id, hospital_department_id, global_designation_id).
 */
async function ensureHospitalDesignation(conn, hospitalId, departmentId, globalDesignationId) {
  if (!globalDesignationId) return null;

  // Check if hospital designation already exists
  const [existing] = await conn.query(
    `SELECT id FROM hospital_designations 
     WHERE hospital_id = ? AND hospital_department_id = ? AND global_designation_id = ?`,
    [hospitalId, departmentId, globalDesignationId]
  );

  if (existing.length > 0) {
    return existing[0].id;
  }

  // Get global designation title
  const [globalRow] = await conn.query(
    'SELECT title, description FROM global_designations WHERE id = ?',
    [globalDesignationId]
  );

  if (globalRow.length === 0) return null;

  const [insertResult] = await conn.query(
    `INSERT INTO hospital_designations 
      (hospital_id, hospital_department_id, global_designation_id, title, description, is_active)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [hospitalId, departmentId, globalDesignationId, globalRow[0].title, globalRow[0].description]
  );

  return insertResult.insertId;
}

/**
 * POST /api/doctors
 * Create a doctor account and profile for the authenticated hospital.
 */
export async function createDoctor(req, res) {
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
    medicalLicenseNumber,
    medical_license_number,
    specialization,
    qualification,
    experienceYears,
    experience_years,
    consultationFee,
    consultation_fee,
    bio,
  } = req.body;

  const fName = (firstName || first_name || '').trim();
  const lName = (lastName || last_name || '').trim();
  const docEmail = (email || '').trim().toLowerCase();
  const deptId = parseInt(departmentId || hospital_department_id, 10);
  const licenseNum = (medicalLicenseNumber || medical_license_number || '').trim();
  const spec = (specialization || '').trim();
  const qual = (qualification || '').trim();
  const expYears = Math.max(0, parseInt(experienceYears || experience_years, 10) || 0);
  const fee = Math.max(0, parseFloat(consultationFee || consultation_fee) || 0.0);
  const globalDesigId = designationId || global_designation_id ? parseInt(designationId || global_designation_id, 10) : null;

  // Validation
  if (!fName || !lName) {
    return res.status(400).json({ success: false, message: 'Doctor first name and last name are required' });
  }
  if (!docEmail || !EMAIL_REGEX.test(docEmail)) {
    return res.status(400).json({ success: false, message: 'A valid email address is required' });
  }
  if (!deptId) {
    return res.status(400).json({ success: false, message: 'Hospital department is required' });
  }
  if (!licenseNum) {
    return res.status(400).json({ success: false, message: 'Medical license number is required' });
  }
  if (!spec) {
    return res.status(400).json({ success: false, message: 'Specialization is required' });
  }
  if (!qual) {
    return res.status(400).json({ success: false, message: 'Medical qualification is required' });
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
        message: `Department '${deptRows[0].dept_name}' is currently inactive. Cannot assign doctors to inactive departments.`,
      });
    }

    // 2. Check duplicate email in users
    const [existingEmail] = await conn.query('SELECT id FROM users WHERE email = ?', [docEmail]);
    if (existingEmail.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `A user account with email '${docEmail}' already exists`,
      });
    }

    // 3. Check duplicate medical license number
    const [existingLicense] = await conn.query(
      'SELECT id FROM doctor_profiles WHERE medical_license_number = ?',
      [licenseNum]
    );
    if (existingLicense.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Medical license number '${licenseNum}' is already registered with another doctor`,
      });
    }

    // 4. Handle temporary password
    let rawPassword = '';
    if (password && password.trim()) {
      const pVal = validatePassword(password.trim());
      if (!pVal.valid) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: pVal.error });
      }
      rawPassword = password.trim();
    } else {
      rawPassword = generateTemporaryPassword();
    }

    const passwordHash = await hashPassword(rawPassword);

    // 5. Get DOCTOR role ID
    const [roleRows] = await conn.query("SELECT id FROM roles WHERE code = 'DOCTOR'");
    if (roleRows.length === 0) {
      await conn.rollback();
      return res.status(500).json({ success: false, message: 'Role DOCTOR is not configured' });
    }
    const roleId = roleRows[0].id;

    // 6. Insert user record (must_change_password = TRUE)
    const [userResult] = await conn.query(
      `INSERT INTO users (
        hospital_id, role_id, email, password_hash, first_name, last_name,
        phone, status, is_verified, must_change_password, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [
        hospitalId,
        roleId,
        docEmail,
        passwordHash,
        fName,
        lName,
        phone?.trim() || null,
        req.user.id,
      ]
    );

    const newUserId = userResult.insertId;

    // 7. Ensure hospital designation if global designation selected
    let hospitalDesigId = null;
    if (globalDesigId) {
      hospitalDesigId = await ensureHospitalDesignation(conn, hospitalId, deptId, globalDesigId);
    }

    // 8. Insert doctor profile
    const [docResult] = await conn.query(
      `INSERT INTO doctor_profiles (
        user_id, hospital_id, hospital_department_id, designation_id,
        medical_license_number, specialization, qualification, experience_years,
        consultation_fee, bio, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE')`,
      [
        newUserId,
        hospitalId,
        deptId,
        hospitalDesigId,
        licenseNum,
        spec,
        qual,
        expYears,
        fee,
        bio?.trim() || null,
      ]
    );

    const newDocProfileId = docResult.insertId;

    await conn.commit();

    // 9. Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'CREATE_DOCTOR',
      entityType: 'DOCTOR',
      entityId: newDocProfileId,
      details: {
        userId: newUserId,
        email: docEmail,
        medicalLicenseNumber: licenseNum,
        specialization: spec,
        departmentId: deptId,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 10. Fetch created record
    const [createdRows] = await pool.query(
      `SELECT 
        dp.id,
        dp.user_id,
        dp.hospital_id,
        dp.hospital_department_id,
        dp.designation_id,
        dp.medical_license_number,
        dp.specialization,
        dp.qualification,
        dp.experience_years,
        dp.consultation_fee,
        dp.bio,
        dp.status AS availability_status,
        dp.created_at,
        dp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.phone,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON dp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      WHERE dp.id = ?`,
      [newDocProfileId]
    );

    const createdDoctor = createdRows[0];
    if (createdDoctor) {
      createdDoctor.must_change_password = Boolean(createdDoctor.must_change_password);
    }

    return res.status(201).json({
      success: true,
      data: {
        doctor: createdDoctor,
        temporaryPassword: rawPassword,
      },
      message: 'Doctor account and profile created successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Create Doctor Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create doctor account',
    });
  } finally {
    conn.release();
  }
}

/**
 * PUT /api/doctors/:id
 * Update doctor profile and professional details.
 */
export async function updateDoctor(req, res) {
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
    medicalLicenseNumber,
    medical_license_number,
    specialization,
    qualification,
    experienceYears,
    experience_years,
    consultationFee,
    consultation_fee,
    bio,
    availabilityStatus,
    status,
  } = req.body;

  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Verify doctor exists and belongs to this hospital
    const [docRows] = await conn.query(
      `SELECT dp.*, u.id AS user_id, u.first_name, u.last_name, u.phone
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       WHERE dp.id = ? AND dp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (docRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'Doctor not found in this hospital',
      });
    }

    const currentDoc = docRows[0];

    // 2. Validate department if changed
    const targetDeptId = parseInt(departmentId || hospital_department_id || currentDoc.hospital_department_id, 10);
    if (targetDeptId !== currentDoc.hospital_department_id) {
      const [deptCheck] = await conn.query(
        'SELECT id, is_active FROM hospital_departments WHERE id = ? AND hospital_id = ?',
        [targetDeptId, hospitalId]
      );
      if (deptCheck.length === 0) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'Selected department does not belong to this hospital',
        });
      }
      if (!deptCheck[0].is_active) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'Selected department is inactive',
        });
      }
    }

    // 3. Validate unique medical license if changed
    const targetLicense = (medicalLicenseNumber || medical_license_number || currentDoc.medical_license_number).trim();
    if (targetLicense !== currentDoc.medical_license_number) {
      const [licenseCheck] = await conn.query(
        'SELECT id FROM doctor_profiles WHERE medical_license_number = ? AND id != ?',
        [targetLicense, id]
      );
      if (licenseCheck.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          message: `Medical license number '${targetLicense}' is already registered to another doctor`,
        });
      }
    }

    // 4. Update users table (name, phone)
    const updatedFirstName = (firstName || first_name || currentDoc.first_name).trim();
    const updatedLastName = (lastName || last_name || currentDoc.last_name).trim();
    const updatedPhone = phone !== undefined ? phone?.trim() || null : currentDoc.phone;

    await conn.query(
      `UPDATE users 
       SET first_name = ?, last_name = ?, phone = ?, updated_at = NOW()
       WHERE id = ?`,
      [updatedFirstName, updatedLastName, updatedPhone, currentDoc.user_id]
    );

    // 5. Handle designation update
    let updatedDesigId = currentDoc.designation_id;
    const incomingDesigId = designationId !== undefined ? designationId : global_designation_id;
    if (incomingDesigId !== undefined) {
      if (incomingDesigId) {
        updatedDesigId = await ensureHospitalDesignation(
          conn,
          hospitalId,
          targetDeptId,
          parseInt(incomingDesigId, 10)
        );
      } else {
        updatedDesigId = null;
      }
    }

    // 6. Availability status
    const allowedAvail = ['AVAILABLE', 'ON_LEAVE', 'BUSY', 'INACTIVE'];
    const incomingAvail = (availabilityStatus || status)?.toUpperCase();
    const updatedAvail = allowedAvail.includes(incomingAvail) ? incomingAvail : currentDoc.status;

    // 7. Update doctor_profiles
    const updatedSpec = (specialization || currentDoc.specialization).trim();
    const updatedQual = (qualification || currentDoc.qualification).trim();
    const updatedExp = experienceYears !== undefined || experience_years !== undefined
      ? parseInt(experienceYears || experience_years, 10) || 0
      : currentDoc.experience_years;
    const updatedFee = consultationFee !== undefined || consultation_fee !== undefined
      ? parseFloat(consultationFee || consultation_fee) || 0.0
      : currentDoc.consultation_fee;
    const updatedBio = bio !== undefined ? bio?.trim() || null : currentDoc.bio;

    await conn.query(
      `UPDATE doctor_profiles SET
        hospital_department_id = ?,
        designation_id = ?,
        medical_license_number = ?,
        specialization = ?,
        qualification = ?,
        experience_years = ?,
        consultation_fee = ?,
        bio = ?,
        status = ?,
        updated_at = NOW()
       WHERE id = ? AND hospital_id = ?`,
      [
        targetDeptId,
        updatedDesigId,
        targetLicense,
        updatedSpec,
        updatedQual,
        updatedExp,
        updatedFee,
        updatedBio,
        updatedAvail,
        id,
        hospitalId,
      ]
    );

    await conn.commit();

    // 8. Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_DOCTOR',
      entityType: 'DOCTOR',
      entityId: id,
      details: {
        specialization: updatedSpec,
        departmentId: targetDeptId,
        availabilityStatus: updatedAvail,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 9. Fetch updated record
    const [updatedRows] = await pool.query(
      `SELECT 
        dp.id,
        dp.user_id,
        dp.hospital_id,
        dp.hospital_department_id,
        dp.designation_id,
        dp.medical_license_number,
        dp.specialization,
        dp.qualification,
        dp.experience_years,
        dp.consultation_fee,
        dp.bio,
        dp.status AS availability_status,
        dp.created_at,
        dp.updated_at,
        u.first_name,
        u.last_name,
        CONCAT(u.first_name, ' ', u.last_name) AS full_name,
        u.email,
        u.phone,
        u.status AS account_status,
        u.must_change_password,
        COALESCE(hd.custom_name, gd.name) AS department_name,
        gd.code AS department_code,
        COALESCE(hdes.title, gdes.title) AS designation_title
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      JOIN hospital_departments hd ON dp.hospital_department_id = hd.id
      JOIN global_departments gd ON hd.global_department_id = gd.id
      LEFT JOIN hospital_designations hdes ON dp.designation_id = hdes.id
      LEFT JOIN global_designations gdes ON hdes.global_designation_id = gdes.id
      WHERE dp.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: updatedRows[0],
      message: 'Doctor profile updated successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Update Doctor Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update doctor profile',
    });
  } finally {
    conn.release();
  }
}

/**
 * PATCH /api/doctors/:id/status
 * Activate or deactivate a doctor account and clinical availability.
 */
export async function updateDoctorStatus(req, res) {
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

    // Verify doctor belongs to this hospital
    const [docRows] = await pool.query(
      `SELECT dp.id, dp.user_id, u.status AS account_status, dp.status AS doc_status
       FROM doctor_profiles dp
       JOIN users u ON dp.user_id = u.id
       WHERE dp.id = ? AND dp.hospital_id = ?`,
      [id, hospitalId]
    );

    if (docRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found in this hospital',
      });
    }

    const currentDoc = docRows[0];

    // Determine target state
    let targetAccountStatus = 'ACTIVE';
    let targetDocStatus = 'AVAILABLE';

    if (isActive !== undefined) {
      if (!isActive) {
        targetAccountStatus = 'INACTIVE';
        targetDocStatus = 'INACTIVE';
      }
    } else if (status) {
      if (status.toUpperCase() === 'INACTIVE') {
        targetAccountStatus = 'INACTIVE';
        targetDocStatus = 'INACTIVE';
      } else {
        targetAccountStatus = 'ACTIVE';
        targetDocStatus = 'AVAILABLE';
      }
    }

    // Update users table status
    await pool.query('UPDATE users SET status = ?, updated_at = NOW() WHERE id = ?', [
      targetAccountStatus,
      currentDoc.user_id,
    ]);

    // Update doctor_profiles table status
    await pool.query('UPDATE doctor_profiles SET status = ?, updated_at = NOW() WHERE id = ?', [
      targetDocStatus,
      id,
    ]);

    // Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_DOCTOR_STATUS',
      entityType: 'DOCTOR',
      entityId: id,
      details: {
        oldAccountStatus: currentDoc.account_status,
        newAccountStatus: targetAccountStatus,
        oldAvailabilityStatus: currentDoc.doc_status,
        newAvailabilityStatus: targetDocStatus,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      data: {
        id: parseInt(id, 10),
        accountStatus: targetAccountStatus,
        availabilityStatus: targetDocStatus,
        isActive: targetAccountStatus === 'ACTIVE',
      },
      message: `Doctor account ${targetAccountStatus === 'ACTIVE' ? 'activated' : 'deactivated'} successfully`,
    });
  } catch (error) {
    console.error('[Update Doctor Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update doctor status',
    });
  }
}
