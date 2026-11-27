import { getDbPool } from '../database/connection.js';
import { hashPassword, comparePassword, validatePassword } from '../utils/password.util.js';
import { signToken } from '../utils/jwt.util.js';
import { triggerUserOnboardingEmail } from '../services/email/email.service.js';

/**
 * Logs an audit event into account_activity_logs.
 */
async function logActivity(pool, { hospitalId, userId, action, entityType, entityId, details, ip, userAgent }) {
  try {
    await pool.query(
      `INSERT INTO account_activity_logs (hospital_id, user_id, action, entity_type, entity_id, ip_address, user_agent, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId || null,
        userId || null,
        action,
        entityType,
        entityId || null,
        ip || null,
        userAgent || null,
        details ? JSON.stringify(details) : null,
      ]
    );
  } catch (err) {
    console.error('[Audit Log Error]:', err.message);
  }
}

/**
 * POST /api/auth/login
 * Validates credentials and returns JWT token and sanitized user profile.
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT u.id, u.hospital_id, u.role_id, r.code AS role_code, r.name AS role_name,
              u.email, u.password_hash, u.first_name, u.last_name, u.status, u.must_change_password
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = ?`,
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const user = rows[0];

    // Check account status
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        code: `ACCOUNT_${user.status}`,
        message: `Your account is ${user.status.toLowerCase()}. Please contact administration.`,
      });
    }

    // Verify bcrypt password
    const passwordMatch = await comparePassword(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Update last_login_at
    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

    // Sign JWT token
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role_code,
      hospitalId: user.hospital_id,
    });

    // Record login activity
    await logActivity(pool, {
      hospitalId: user.hospital_id,
      userId: user.id,
      action: 'LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: { role: user.role_code },
      ip: req.ip || req.connection?.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    // Return sanitized profile (never exposing password hash)
    const sanitizedUser = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role_code,
      roleName: user.role_name,
      hospitalId: user.hospital_id,
      mustChangePassword: Boolean(user.must_change_password),
    };

    return res.status(200).json({
      success: true,
      message: 'Authentication successful',
      token,
      user: sanitizedUser,
      data: {
        token,
        user: sanitizedUser,
      },
    });

  } catch (error) {
    console.error('[Login Controller Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication',
    });
  }
}

/**
 * POST /api/auth/logout
 * Acknowledges user logout and logs audit trail.
 */
export async function logout(req, res) {
  try {
    const pool = getDbPool();
    if (req.user) {
      await logActivity(pool, {
        hospitalId: req.user.hospitalId,
        userId: req.user.id,
        action: 'LOGOUT',
        entityType: 'USER',
        entityId: req.user.id,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('[Logout Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Error processing logout',
    });
  }
}

/**
 * GET /api/auth/me
 * Returns authenticated user identity and tenant context.
 */
export async function me(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}

/**
 * POST /api/auth/change-password
 * Allows authenticated user to update their password.
 */
export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    const validation = validatePassword(newPassword);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const pool = getDbPool();
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
      });
    }

    const currentHash = rows[0].password_hash;
    const isCurrentValid = await comparePassword(currentPassword, currentHash);
    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Check if new password is identical to old password
    const isSamePassword = await comparePassword(newPassword, currentHash);
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: 'New password cannot be the same as the current password',
      });
    }

    // Hash new password and clear must_change_password flag
    const newHash = await hashPassword(newPassword);
    await pool.query(
      'UPDATE users SET password_hash = ?, must_change_password = FALSE, updated_at = NOW() WHERE id = ?',
      [newHash, userId]
    );

    await logActivity(pool, {
      hospitalId: req.user.hospitalId,
      userId: req.user.id,
      action: 'CHANGE_PASSWORD',
      entityType: 'USER',
      entityId: userId,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('[Change Password Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while changing password',
    });
  }
}

/**
 * POST /api/auth/provision/hospital-admin
 * Super Admin creates a Hospital Admin for a designated hospital.
 */
export async function provisionHospitalAdmin(req, res) {
  try {
    const { hospitalId, email, password, firstName, lastName, phone } = req.body;

    if (!hospitalId || !email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: hospitalId, email, password, firstName, lastName',
      });
    }

    const validation = validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const pool = getDbPool();

    // Verify hospital exists
    const [hospRows] = await pool.query('SELECT id, name FROM hospitals WHERE id = ?', [hospitalId]);
    if (hospRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found' });
    }

    // Verify email is unique
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists' });
    }

    const [roleRows] = await pool.query("SELECT id FROM roles WHERE code = 'HOSPITAL_ADMIN'");
    const roleId = roleRows[0].id;
    const passwordHash = await hashPassword(password);

    const [insertResult] = await pool.query(
      `INSERT INTO users (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [hospitalId, roleId, email.trim().toLowerCase(), passwordHash, firstName.trim(), lastName.trim(), phone || null, req.user.id]
    );

    // Create assignment mapping
    await pool.query(
      'INSERT INTO hospital_admin_assignments (hospital_id, user_id, created_by) VALUES (?, ?, ?)',
      [hospitalId, insertResult.insertId, req.user.id]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'PROVISION_HOSPITAL_ADMIN',
      entityType: 'USER',
      entityId: insertResult.insertId,
      details: { email },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Trigger automated onboarding email with login credentials and portal URL
    triggerUserOnboardingEmail(pool, {
      userId: insertResult.insertId,
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      roleTitle: 'Hospital Administrator',
      temporaryPassword: password,
      portalUrl: process.env.HOSPITAL_ADMIN_PORTAL_URL || 'http://localhost:3002/login',
      portalName: 'Hospital Admin Panel',
      hospitalId,
    }).catch(err => console.error('[Email Trigger Error - Provision Hospital Admin]:', err.message));

    return res.status(201).json({
      success: true,
      message: 'Hospital Admin account provisioned successfully',
      userId: insertResult.insertId,
    });
  } catch (error) {
    console.error('[Provision Hospital Admin Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/auth/provision/doctor
 * Hospital Admin provisions a Doctor account for their assigned hospital.
 */
export async function provisionDoctor(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    const { departmentId, designationId, medicalLicenseNumber, specialization, qualification, consultationFee, email, password, firstName, lastName, phone } = req.body;

    if (!departmentId || !medicalLicenseNumber || !specialization || !email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        message: 'Missing required doctor fields (departmentId, medicalLicenseNumber, specialization, email, password, firstName, lastName)',
      });
    }

    const validation = validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const pool = getDbPool();

    // Verify department belongs to this hospital
    const [deptRows] = await pool.query(
      'SELECT id FROM hospital_departments WHERE id = ? AND hospital_id = ?',
      [departmentId, hospitalId]
    );
    if (deptRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid department: Department does not belong to your hospital',
      });
    }

    // Check duplicate email
    const [existingEmail] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (existingEmail.length > 0) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    // Check unique medical license
    const [existingLicense] = await pool.query('SELECT id FROM doctor_profiles WHERE medical_license_number = ?', [medicalLicenseNumber.trim()]);
    if (existingLicense.length > 0) {
      return res.status(409).json({ success: false, message: 'Medical license number is already registered' });
    }

    const [roleRows] = await pool.query("SELECT id FROM roles WHERE code = 'DOCTOR'");
    const roleId = roleRows[0].id;
    const passwordHash = await hashPassword(password);

    const [userResult] = await pool.query(
      `INSERT INTO users (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [hospitalId, roleId, email.trim().toLowerCase(), passwordHash, firstName.trim(), lastName.trim(), phone || null, req.user.id]
    );

    const [docResult] = await pool.query(
      `INSERT INTO doctor_profiles (user_id, hospital_id, hospital_department_id, designation_id, medical_license_number, specialization, qualification, consultation_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        hospitalId,
        departmentId,
        designationId || null,
        medicalLicenseNumber.trim(),
        specialization.trim(),
        qualification || 'MBBS',
        consultationFee || 0.00,
      ]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'PROVISION_DOCTOR',
      entityType: 'USER',
      entityId: userResult.insertId,
      details: { doctorProfileId: docResult.insertId, license: medicalLicenseNumber },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Trigger automated onboarding email with login credentials and portal URL
    triggerUserOnboardingEmail(pool, {
      userId: userResult.insertId,
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      roleTitle: 'Doctor',
      temporaryPassword: password,
      portalUrl: process.env.DOCTOR_PORTAL_URL || 'http://localhost:3003/login',
      portalName: 'Doctor Clinical Portal',
      hospitalId,
      specialization: specialization.trim(),
    }).catch(err => console.error('[Email Trigger Error - Provision Doctor]:', err.message));

    return res.status(201).json({
      success: true,
      message: 'Doctor account provisioned successfully',
      userId: userResult.insertId,
      doctorProfileId: docResult.insertId,
    });
  } catch (error) {
    console.error('[Provision Doctor Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/auth/provision/staff
 * Hospital Admin provisions a Staff account for their assigned hospital.
 */
export async function provisionStaff(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    const { departmentId, designationId, staffType, employeeCode, email, password, firstName, lastName, phone } = req.body;

    if (!departmentId || !staffType || !employeeCode || !email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        message: 'Missing required staff fields (departmentId, staffType, employeeCode, email, password, firstName, lastName)',
      });
    }

    const validation = validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const pool = getDbPool();

    // Verify department belongs to this hospital
    const [deptRows] = await pool.query(
      'SELECT id FROM hospital_departments WHERE id = ? AND hospital_id = ?',
      [departmentId, hospitalId]
    );
    if (deptRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid department: Department does not belong to your hospital',
      });
    }

    // Check duplicate email
    const [existingEmail] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (existingEmail.length > 0) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    // Check duplicate employee code within this hospital
    const [existingCode] = await pool.query(
      'SELECT id FROM hospital_staff_profiles WHERE hospital_id = ? AND employee_code = ?',
      [hospitalId, employeeCode.trim()]
    );
    if (existingCode.length > 0) {
      return res.status(409).json({ success: false, message: 'Employee code already exists in your hospital' });
    }

    const [roleRows] = await pool.query("SELECT id FROM roles WHERE code = 'STAFF'");
    const roleId = roleRows[0].id;
    const passwordHash = await hashPassword(password);

    const [userResult] = await pool.query(
      `INSERT INTO users (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
      [hospitalId, roleId, email.trim().toLowerCase(), passwordHash, firstName.trim(), lastName.trim(), phone || null, req.user.id]
    );

    const [staffResult] = await pool.query(
      `INSERT INTO hospital_staff_profiles (user_id, hospital_id, hospital_department_id, designation_id, staff_type, employee_code, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        hospitalId,
        departmentId,
        designationId || null,
        staffType,
        employeeCode.trim(),
        phone || null,
      ]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'PROVISION_STAFF',
      entityType: 'USER',
      entityId: userResult.insertId,
      details: { staffProfileId: staffResult.insertId, staffType, employeeCode },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Trigger automated onboarding email with login credentials and portal URL
    triggerUserOnboardingEmail(pool, {
      userId: userResult.insertId,
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      roleTitle: `Hospital Staff (${staffType})`,
      temporaryPassword: password,
      portalUrl: process.env.STAFF_PORTAL_URL || 'http://localhost:3004/login',
      portalName: 'Hospital Staff Operations Desk',
      hospitalId,
    }).catch(err => console.error('[Email Trigger Error - Provision Staff]:', err.message));

    return res.status(201).json({
      success: true,
      message: 'Staff account provisioned successfully',
      userId: userResult.insertId,
      staffProfileId: staffResult.insertId,
    });
  } catch (error) {
    console.error('[Provision Staff Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

