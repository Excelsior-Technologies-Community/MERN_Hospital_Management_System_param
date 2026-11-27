import { verifyToken } from '../utils/jwt.util.js';
import { getDbPool } from '../database/connection.js';

/**
 * Authentication Middleware
 * Validates JWT Bearer token and attaches fresh user record to req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing or malformed',
      });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          message: 'Session has expired. Please log in again.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid authentication token',
      });
    }

    // Fetch fresh user record from database
    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT u.id, u.hospital_id, u.role_id, r.code AS role, u.email,
              u.first_name, u.last_name, u.status, u.must_change_password
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`,
      [decoded.userId]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User account associated with token no longer exists',
      });
    }

    const user = rows[0];

    // Validate account status
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        code: `ACCOUNT_${user.status}`,
        message: `Account is currently ${user.status.toLowerCase()}. Please contact the administrator.`,
      });
    }

    // Attach authenticated user identity to request
    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
      hospitalId: user.hospital_id,
      hospital_id: user.hospital_id,
      mustChangePassword: Boolean(user.must_change_password),
    };

    // Attach staff designation context if staff member
    if (user.role === 'STAFF') {
      const [staffRows] = await pool.query(
        `SELECT sp.staff_type, gd.code AS designation_code, gd.title AS designation_title, hd.title AS hospital_designation_title
         FROM hospital_staff_profiles sp
         LEFT JOIN hospital_designations hd ON sp.designation_id = hd.id
         LEFT JOIN global_designations gd ON hd.global_designation_id = gd.id
         WHERE sp.user_id = ?`,
        [user.id]
      );
      if (staffRows.length > 0) {
        const s = staffRows[0];
        req.user.staffType = s.staff_type;
        req.user.designationCode = s.designation_code;
        req.user.designationTitle = s.hospital_designation_title || s.designation_title;
        req.user.isPharmacist = s.staff_type === 'PHARMACIST' ||
          ['CHIEF_PHARMACIST', 'DISPENSING_PHARMACIST'].includes(s.designation_code) ||
          (s.designation_title && s.designation_title.toLowerCase().includes('pharmacist')) ||
          (s.hospital_designation_title && s.hospital_designation_title.toLowerCase().includes('pharmacist'));
      }
    }

    next();
  } catch (error) {
    console.error('[Auth Middleware Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal error during authentication check',
    });
  }
}

