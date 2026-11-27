import { getDbPool } from '../database/connection.js';
import { hashPassword, validatePassword, generateTemporaryPassword } from '../utils/password.util.js';
import { signToken } from '../utils/jwt.util.js';
import { logActivity } from '../utils/audit.util.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_GENDERS = ['MALE', 'FEMALE', 'OTHER'];
const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'];

/**
 * Helper to generate a hospital-scoped, collision-free UHID
 * Format: [HOSPITAL_CODE]-UHID-YYYY-XXXXX
 */
async function generateUHID(conn, hospitalId) {
  const [hospRows] = await conn.query('SELECT code FROM hospitals WHERE id = ?', [hospitalId]);
  const hospCode = hospRows.length > 0 && hospRows[0].code ? hospRows[0].code : 'HOSP';
  const year = new Date().getFullYear();
  const prefix = `${hospCode}-UHID-${year}-`;

  const [countRows] = await conn.query(
    'SELECT COUNT(*) AS total FROM patients WHERE hospital_id = ? AND uhid LIKE ?',
    [hospitalId, `${prefix}%`]
  );

  let seq = (countRows[0]?.total || 0) + 1;
  let candidate = `${prefix}${String(seq).padStart(5, '0')}`;

  let [existing] = await conn.query(
    'SELECT id FROM patients WHERE hospital_id = ? AND uhid = ?',
    [hospitalId, candidate]
  );

  while (existing.length > 0) {
    seq++;
    candidate = `${prefix}${String(seq).padStart(5, '0')}`;
    [existing] = await conn.query(
      'SELECT id FROM patients WHERE hospital_id = ? AND uhid = ?',
      [hospitalId, candidate]
    );
  }

  return candidate;
}

/**
 * GET /api/patients/meta
 * Retrieve registration metadata, blood groups, genders, location masters, and active hospitals.
 */
export async function getPatientMeta(req, res) {
  try {
    const pool = getDbPool();

    // Fetch active hospitals for portal registration selector
    const [hospitals] = await pool.query(
      `SELECT id, code, name, city_id, state_id 
       FROM hospitals 
       WHERE status = 'ACTIVE' 
       ORDER BY name ASC`
    );

    // Fetch countries
    const [countries] = await pool.query(
      `SELECT id, code, name, phone_code 
       FROM countries 
       WHERE is_active = TRUE 
       ORDER BY name ASC`
    );

    let currentHospital = null;
    if (req.user?.hospitalId) {
      const [curr] = await pool.query(
        'SELECT id, code, name FROM hospitals WHERE id = ?',
        [req.user.hospitalId]
      );
      if (curr.length > 0) {
        currentHospital = curr[0];
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        genders: VALID_GENDERS,
        bloodGroups: VALID_BLOOD_GROUPS,
        countries,
        hospitals,
        currentHospital,
      },
      message: 'Patient metadata retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Patient Meta Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve patient form metadata',
    });
  }
}

/**
 * POST /api/patients/register
 * Public self-registration for patients through the Patient Portal.
 */
export async function registerPatientSelf(req, res) {
  const {
    hospitalId,
    hospital_id,
    firstName,
    first_name,
    lastName,
    last_name,
    email,
    password,
    phone,
    dateOfBirth,
    date_of_birth,
    gender,
    bloodGroup,
    blood_group,
    address,
    cityId,
    city_id,
    stateId,
    state_id,
    countryId,
    country_id,
    postalCode,
    postal_code,
    emergencyContactName,
    emergency_contact_name,
    emergencyContactRelation,
    emergency_contact_relation,
    emergencyContactPhone,
    emergency_contact_phone,
  } = req.body;

  const targetHospitalId = parseInt(hospitalId || hospital_id, 10);
  const fName = (firstName || first_name || '').trim();
  const lName = (lastName || last_name || '').trim();
  const patientEmail = (email || '').trim().toLowerCase();
  const patientPhone = (phone || '').trim();
  const dob = (dateOfBirth || date_of_birth || '').trim();
  const pGender = (gender || '').trim().toUpperCase();
  const pBlood = (bloodGroup || blood_group || 'UNKNOWN').trim().toUpperCase();

  // Basic validation
  if (!targetHospitalId) {
    return res.status(400).json({ success: false, message: 'Please select a hospital for registration' });
  }
  if (!fName || !lName) {
    return res.status(400).json({ success: false, message: 'First name and last name are required' });
  }
  if (!patientEmail || !EMAIL_REGEX.test(patientEmail)) {
    return res.status(400).json({ success: false, message: 'A valid email address is required' });
  }
  if (!patientPhone) {
    return res.status(400).json({ success: false, message: 'Phone number is required' });
  }
  if (!dob) {
    return res.status(400).json({ success: false, message: 'Date of birth is required' });
  }
  if (!VALID_GENDERS.includes(pGender)) {
    return res.status(400).json({ success: false, message: `Gender must be one of: ${VALID_GENDERS.join(', ')}` });
  }
  if (!password) {
    return res.status(400).json({ success: false, message: 'Password is required' });
  }

  const pwVal = validatePassword(password);
  if (!pwVal.valid) {
    return res.status(400).json({ success: false, message: pwVal.error || 'Password requirement failed' });
  }

  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Verify hospital exists and is active
    const [hospRows] = await conn.query('SELECT id, name, status FROM hospitals WHERE id = ?', [targetHospitalId]);
    if (hospRows.length === 0 || hospRows[0].status !== 'ACTIVE') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Selected hospital is inactive or invalid' });
    }

    // 2. Check unique email in users table
    const [existingEmail] = await conn.query('SELECT id FROM users WHERE email = ?', [patientEmail]);
    if (existingEmail.length > 0) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: `An account with email '${patientEmail}' already exists` });
    }

    // 3. Generate hospital-scoped UHID
    const uhid = await generateUHID(conn, targetHospitalId);

    // 4. Look up PATIENT role
    const [roleRows] = await conn.query("SELECT id FROM roles WHERE code = 'PATIENT'");
    if (roleRows.length === 0) {
      await conn.rollback();
      return res.status(500).json({ success: false, message: 'System role PATIENT is not configured' });
    }
    const patientRoleId = roleRows[0].id;

    // 5. Create user record
    const hashedPassword = await hashPassword(password);
    const [userResult] = await conn.query(
      `INSERT INTO users 
        (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, FALSE)`,
      [targetHospitalId, patientRoleId, patientEmail, hashedPassword, fName, lName, patientPhone]
    );
    const newUserId = userResult.insertId;

    // 6. Create patient record
    const [patientResult] = await conn.query(
      `INSERT INTO patients (
        hospital_id, uhid, user_id, first_name, last_name, date_of_birth, gender, blood_group,
        phone, email, address, city_id, state_id, country_id, postal_code,
        emergency_contact_name, emergency_contact_relation, emergency_contact_phone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        targetHospitalId,
        uhid,
        newUserId,
        fName,
        lName,
        dob,
        pGender,
        VALID_BLOOD_GROUPS.includes(pBlood) ? pBlood : 'UNKNOWN',
        patientPhone,
        patientEmail,
        address?.trim() || null,
        cityId || city_id || null,
        stateId || state_id || null,
        countryId || country_id || null,
        postalCode || postal_code || null,
        emergencyContactName || emergency_contact_name || null,
        emergencyContactRelation || emergency_contact_relation || null,
        emergencyContactPhone || emergency_contact_phone || null,
      ]
    );
    const newPatientId = patientResult.insertId;

    await conn.commit();

    // 7. Audit log
    await logActivity(pool, {
      hospitalId: targetHospitalId,
      userId: newUserId,
      action: 'PATIENT_SELF_REGISTRATION',
      entityType: 'PATIENT',
      entityId: newPatientId,
      details: { uhid, email: patientEmail, name: `${fName} ${lName}` },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 8. Sign JWT Token for instant authenticated session
    const token = signToken({
      userId: newUserId,
      email: patientEmail,
      role: 'PATIENT',
      hospitalId: targetHospitalId,
    });

    const userObj = {
      id: newUserId,
      email: patientEmail,
      firstName: fName,
      lastName: lName,
      role: 'PATIENT',
      roleName: 'Registered Patient',
      hospitalId: targetHospitalId,
      mustChangePassword: false,
    };

    const patientObj = {
      id: newPatientId,
      hospitalId: targetHospitalId,
      uhid,
      userId: newUserId,
      firstName: fName,
      lastName: lName,
      fullName: `${fName} ${lName}`,
      email: patientEmail,
      phone: patientPhone,
      dateOfBirth: dob,
      gender: pGender,
      bloodGroup: pBlood,
    };

    return res.status(201).json({
      success: true,
      token,
      user: userObj,
      patient: patientObj,
      message: 'Patient registered successfully. Welcome to the Patient Portal!',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Register Patient Self Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to complete registration' });
  } finally {
    conn.release();
  }
}

/**
 * GET /api/patients
 * List patients for the authenticated hospital tenant (with search, filter, pagination).
 */
export async function getPatients(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(403).json({ success: false, message: 'Hospital tenant not assigned' });
    }

    const {
      search = '',
      gender = 'ALL',
      bloodGroup = 'ALL',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const pool = getDbPool();

    let whereConditions = ['p.hospital_id = ?'];
    let queryParams = [hospitalId];

    // Search by name, UHID, phone, or email
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereConditions.push(
        '(p.first_name LIKE ? OR p.last_name LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ? OR p.uhid LIKE ? OR p.phone LIKE ? OR p.email LIKE ?)'
      );
      queryParams.push(term, term, term, term, term, term);
    }

    // Filter by gender
    if (gender && gender !== 'ALL') {
      whereConditions.push('p.gender = ?');
      queryParams.push(gender.toUpperCase());
    }

    // Filter by blood group
    if (bloodGroup && bloodGroup !== 'ALL') {
      whereConditions.push('p.blood_group = ?');
      queryParams.push(bloodGroup.toUpperCase());
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM patients p ${whereClause}`,
      queryParams
    );

    // List query
    const listQuery = `
      SELECT 
        p.id,
        p.hospital_id,
        p.uhid,
        p.user_id,
        p.first_name,
        p.last_name,
        CONCAT(p.first_name, ' ', p.last_name) AS full_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.phone,
        p.email,
        p.address,
        p.postal_code,
        p.created_at,
        p.updated_at,
        u.status AS portal_account_status,
        u.last_login_at,
        (SELECT COUNT(*) FROM patient_allergies pa WHERE pa.patient_id = p.id) AS allergies_count,
        (SELECT COUNT(*) FROM patient_chronic_conditions pc WHERE pc.patient_id = p.id) AS chronic_conditions_count
      FROM patients p
      LEFT JOIN users u ON p.user_id = u.id
      ${whereClause}
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?
    `;

    const [patients] = await pool.query(listQuery, [...queryParams, limitNum, offset]);

    return res.status(200).json({
      success: true,
      data: {
        patients,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
      message: 'Patients retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Patients Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve patients' });
  }
}

/**
 * GET /api/patients/:id
 * Retrieve complete patient details, including longitudinal clinical history.
 */
export async function getPatientById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    // 1. Fetch patient core record
    const [rows] = await pool.query(
      `SELECT 
        p.*,
        CONCAT(p.first_name, ' ', p.last_name) AS full_name,
        c.name AS city_name,
        s.name AS state_name,
        cnt.name AS country_name,
        h.name AS hospital_name,
        h.code AS hospital_code,
        u.status AS portal_account_status,
        u.last_login_at,
        CONCAT(creator.first_name, ' ', creator.last_name) AS creator_name
      FROM patients p
      LEFT JOIN hospitals h ON p.hospital_id = h.id
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN cities c ON p.city_id = c.id
      LEFT JOIN states s ON p.state_id = s.id
      LEFT JOIN countries cnt ON p.country_id = cnt.id
      LEFT JOIN users creator ON p.created_by = creator.id
      WHERE p.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const patient = rows[0];

    // Access control:
    // If PATIENT: must match user_id
    if (req.user.role === 'PATIENT') {
      if (patient.user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only view your own records' });
      }
    } else {
      // Hospital roles (HOSPITAL_ADMIN, STAFF, DOCTOR): Must belong to same hospital
      if (patient.hospital_id !== req.user.hospitalId) {
        return res.status(404).json({ success: false, message: 'Patient not found in your hospital' });
      }
    }

    // 2. Fetch allergies
    const [allergies] = await pool.query(
      `SELECT pa.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
       FROM patient_allergies pa
       LEFT JOIN users u ON pa.recorded_by = u.id
       WHERE pa.patient_id = ?
       ORDER BY pa.recorded_at DESC`,
      [id]
    );

    // 3. Fetch chronic conditions
    const [chronicConditions] = await pool.query(
      `SELECT pc.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
       FROM patient_chronic_conditions pc
       LEFT JOIN users u ON pc.recorded_by = u.id
       WHERE pc.patient_id = ?
       ORDER BY pc.recorded_at DESC`,
      [id]
    );

    // 4. Fetch current medicines
    const [currentMedicines] = await pool.query(
      `SELECT * FROM patient_current_medicines 
       WHERE patient_id = ? 
       ORDER BY is_active DESC, recorded_at DESC`,
      [id]
    );

    // 5. Fetch vitals history
    const [vitals] = await pool.query(
      `SELECT pv.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
       FROM patient_vitals pv
       LEFT JOIN users u ON pv.recorded_by_user_id = u.id
       WHERE pv.patient_id = ?
       ORDER BY pv.recorded_at DESC`,
      [id]
    );

    // 6. Fetch medical history events
    const [medicalHistory] = await pool.query(
      `SELECT pm.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
       FROM patient_medical_history pm
       LEFT JOIN users u ON pm.recorded_by = u.id
       WHERE pm.patient_id = ?
       ORDER BY pm.recorded_at DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...patient,
        allergies,
        chronicConditions,
        currentMedicines,
        vitals,
        medicalHistory,
      },
      message: 'Patient details retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Patient By ID Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve patient details' });
  }
}

/**
 * GET /api/patients/me
 * Retrieve profile of currently authenticated patient.
 */
export async function getPatientMe(req, res) {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No patient record linked to this user account' });
    }

    req.params.id = rows[0].id;
    return getPatientById(req, res);
  } catch (error) {
    console.error('[Get Patient Me Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve profile' });
  }
}

/**
 * POST /api/patients
 * Hospital Admin / Staff registers a patient within the hospital tenant.
 */
export async function createPatient(req, res) {
  const hospitalId = req.user.hospitalId;
  if (!hospitalId) {
    return res.status(403).json({ success: false, message: 'Hospital tenant not assigned' });
  }

  const {
    firstName,
    first_name,
    lastName,
    last_name,
    dateOfBirth,
    date_of_birth,
    gender,
    bloodGroup,
    blood_group,
    phone,
    email,
    address,
    cityId,
    city_id,
    stateId,
    state_id,
    countryId,
    country_id,
    postalCode,
    postal_code,
    emergencyContactName,
    emergency_contact_name,
    emergencyContactRelation,
    emergency_contact_relation,
    emergencyContactPhone,
    emergency_contact_phone,
    uhid: customUhid,
    createPortalAccount,
    password,
    initialAllergies,
    initialConditions,
  } = req.body;

  const fName = (firstName || first_name || '').trim();
  const lName = (lastName || last_name || '').trim();
  const dob = (dateOfBirth || date_of_birth || '').trim();
  const pGender = (gender || '').trim().toUpperCase();
  const pBlood = (bloodGroup || blood_group || 'UNKNOWN').trim().toUpperCase();
  const pPhone = (phone || '').trim();
  const pEmail = (email || '').trim().toLowerCase();

  // Basic validation
  if (!fName || !lName) {
    return res.status(400).json({ success: false, message: 'Patient first name and last name are required' });
  }
  if (!dob) {
    return res.status(400).json({ success: false, message: 'Date of birth is required' });
  }
  if (!VALID_GENDERS.includes(pGender)) {
    return res.status(400).json({ success: false, message: `Gender must be one of: ${VALID_GENDERS.join(', ')}` });
  }
  if (!pPhone) {
    return res.status(400).json({ success: false, message: 'Phone number is required' });
  }
  if (pEmail && !EMAIL_REGEX.test(pEmail)) {
    return res.status(400).json({ success: false, message: 'Invalid email address format' });
  }

  const pool = getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Resolve UHID
    let targetUhid = (customUhid || '').trim().toUpperCase();
    if (targetUhid) {
      // Check hospital-wise uniqueness
      const [existingUhid] = await conn.query(
        'SELECT id FROM patients WHERE hospital_id = ? AND uhid = ?',
        [hospitalId, targetUhid]
      );
      if (existingUhid.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          message: `UHID '${targetUhid}' already exists in this hospital`,
        });
      }
    } else {
      targetUhid = await generateUHID(conn, hospitalId);
    }

    // 2. Optional online portal user provisioning
    let linkedUserId = null;
    let temporaryPassword = null;

    if (createPortalAccount || (pEmail && password)) {
      if (!pEmail) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: 'Email address is required to create a patient portal account' });
      }

      // Check unique email
      const [existingEmail] = await conn.query('SELECT id FROM users WHERE email = ?', [pEmail]);
      if (existingEmail.length > 0) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: `A user account with email '${pEmail}' already exists` });
      }

      const [roleRows] = await conn.query("SELECT id FROM roles WHERE code = 'PATIENT'");
      const patientRoleId = roleRows[0].id;

      if (password && password.trim()) {
        const val = validatePassword(password.trim());
        if (!val.valid) {
          await conn.rollback();
          return res.status(400).json({ success: false, message: val.error || 'Password validation failed' });
        }
        temporaryPassword = password.trim();
      } else {
        temporaryPassword = generateTemporaryPassword(10);
      }

      const hashedPassword = await hashPassword(temporaryPassword);
      const [userResult] = await conn.query(
        `INSERT INTO users 
          (hospital_id, role_id, email, password_hash, first_name, last_name, phone, status, is_verified, must_change_password, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, ?)`,
        [hospitalId, patientRoleId, pEmail, hashedPassword, fName, lName, pPhone, req.user.id]
      );
      linkedUserId = userResult.insertId;
    }

    // 3. Insert patient record
    const [patientResult] = await conn.query(
      `INSERT INTO patients (
        hospital_id, uhid, user_id, first_name, last_name, date_of_birth, gender, blood_group,
        phone, email, address, city_id, state_id, country_id, postal_code,
        emergency_contact_name, emergency_contact_relation, emergency_contact_phone, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        targetUhid,
        linkedUserId,
        fName,
        lName,
        dob,
        VALID_GENDERS.includes(pGender) ? pGender : 'OTHER',
        VALID_BLOOD_GROUPS.includes(pBlood) ? pBlood : 'UNKNOWN',
        pPhone,
        pEmail || null,
        address?.trim() || null,
        cityId || city_id || null,
        stateId || state_id || null,
        countryId || country_id || null,
        postalCode || postal_code || null,
        emergencyContactName || emergency_contact_name || null,
        emergencyContactRelation || emergency_contact_relation || null,
        emergencyContactPhone || emergency_contact_phone || null,
        req.user.id,
      ]
    );

    const newPatientId = patientResult.insertId;

    // 4. Initial allergies if provided
    if (Array.isArray(initialAllergies) && initialAllergies.length > 0) {
      for (const item of initialAllergies) {
        if (item.allergen?.trim()) {
          await conn.query(
            `INSERT INTO patient_allergies (hospital_id, patient_id, allergen, severity, reaction, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              hospitalId,
              newPatientId,
              item.allergen.trim(),
              ['MILD', 'MODERATE', 'SEVERE'].includes(item.severity) ? item.severity : 'MODERATE',
              item.reaction?.trim() || null,
              req.user.id,
            ]
          );
        }
      }
    }

    // 5. Initial chronic conditions if provided
    if (Array.isArray(initialConditions) && initialConditions.length > 0) {
      for (const item of initialConditions) {
        if (item.conditionName?.trim()) {
          await conn.query(
            `INSERT INTO patient_chronic_conditions (hospital_id, patient_id, condition_name, diagnosed_year, notes, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              hospitalId,
              newPatientId,
              item.conditionName.trim(),
              item.diagnosedYear?.trim() || null,
              item.notes?.trim() || null,
              req.user.id,
            ]
          );
        }
      }
    }

    await conn.commit();

    // 6. Audit log
    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'REGISTER_PATIENT',
      entityType: 'PATIENT',
      entityId: newPatientId,
      details: { uhid: targetUhid, name: `${fName} ${lName}`, phone: pPhone },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // 7. Fetch created patient
    const [createdRows] = await pool.query(
      `SELECT p.*, CONCAT(p.first_name, ' ', p.last_name) AS full_name 
       FROM patients p WHERE p.id = ?`,
      [newPatientId]
    );

    return res.status(201).json({
      success: true,
      data: {
        patient: createdRows[0],
        temporaryPassword,
      },
      message: 'Patient registered successfully',
    });
  } catch (error) {
    await conn.rollback();
    console.error('[Create Patient Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to register patient' });
  } finally {
    conn.release();
  }
}

/**
 * PUT /api/patients/:id
 * Update patient profile and contact details. Preserves historical clinical data.
 */
export async function updatePatient(req, res) {
  const { id } = req.params;
  const pool = getDbPool();

  try {
    // 1. Fetch current patient record
    const [existingRows] = await pool.query('SELECT * FROM patients WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const currentPatient = existingRows[0];

    // Access control
    if (req.user.role === 'PATIENT') {
      if (currentPatient.user_id !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied: You may only update your own profile' });
      }
    } else {
      if (currentPatient.hospital_id !== req.user.hospitalId) {
        return res.status(404).json({ success: false, message: 'Patient not found in your hospital' });
      }
      if (req.user.role === 'DOCTOR') {
        return res.status(403).json({ success: false, message: 'Doctors cannot modify core patient registration demographics' });
      }
    }

    const {
      firstName,
      first_name,
      lastName,
      last_name,
      dateOfBirth,
      date_of_birth,
      gender,
      bloodGroup,
      blood_group,
      phone,
      email,
      address,
      cityId,
      city_id,
      stateId,
      state_id,
      countryId,
      country_id,
      postalCode,
      postal_code,
      emergencyContactName,
      emergency_contact_name,
      emergencyContactRelation,
      emergency_contact_relation,
      emergencyContactPhone,
      emergency_contact_phone,
      newAllergy,
      newChronicCondition,
    } = req.body;

    const fName = (firstName || first_name || currentPatient.first_name).trim();
    const lName = (lastName || last_name || currentPatient.last_name).trim();
    const dob = (dateOfBirth || date_of_birth || currentPatient.date_of_birth);
    const pGender = (gender || currentPatient.gender).toUpperCase();
    const pBlood = (bloodGroup || blood_group || currentPatient.blood_group).toUpperCase();
    const pPhone = (phone || currentPatient.phone).trim();
    const pEmail = email !== undefined ? (email ? email.trim().toLowerCase() : null) : currentPatient.email;

    if (!fName || !lName) {
      return res.status(400).json({ success: false, message: 'First name and last name are required' });
    }
    if (pEmail && !EMAIL_REGEX.test(pEmail)) {
      return res.status(400).json({ success: false, message: 'Invalid email address format' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 2. Update patients table
      await conn.query(
        `UPDATE patients SET
          first_name = ?,
          last_name = ?,
          date_of_birth = ?,
          gender = ?,
          blood_group = ?,
          phone = ?,
          email = ?,
          address = ?,
          city_id = ?,
          state_id = ?,
          country_id = ?,
          postal_code = ?,
          emergency_contact_name = ?,
          emergency_contact_relation = ?,
          emergency_contact_phone = ?,
          updated_at = NOW()
         WHERE id = ?`,
        [
          fName,
          lName,
          dob,
          VALID_GENDERS.includes(pGender) ? pGender : currentPatient.gender,
          VALID_BLOOD_GROUPS.includes(pBlood) ? pBlood : currentPatient.blood_group,
          pPhone,
          pEmail,
          address !== undefined ? (address?.trim() || null) : currentPatient.address,
          cityId || city_id !== undefined ? (cityId || city_id || null) : currentPatient.city_id,
          stateId || state_id !== undefined ? (stateId || state_id || null) : currentPatient.state_id,
          countryId || country_id !== undefined ? (countryId || country_id || null) : currentPatient.country_id,
          postalCode || postal_code !== undefined ? (postalCode || postal_code || null) : currentPatient.postal_code,
          emergencyContactName || emergency_contact_name !== undefined ? (emergencyContactName || emergency_contact_name || null) : currentPatient.emergency_contact_name,
          emergencyContactRelation || emergency_contact_relation !== undefined ? (emergencyContactRelation || emergency_contact_relation || null) : currentPatient.emergency_contact_relation,
          emergencyContactPhone || emergency_contact_phone !== undefined ? (emergencyContactPhone || emergency_contact_phone || null) : currentPatient.emergency_contact_phone,
          id,
        ]
      );

      // 3. If patient has a linked users record, keep user profile synchronized
      if (currentPatient.user_id) {
        await conn.query(
          `UPDATE users SET first_name = ?, last_name = ?, phone = ?, updated_at = NOW() WHERE id = ?`,
          [fName, lName, pPhone, currentPatient.user_id]
        );
      }

      // 4. Preserve clinical history: If a new allergy is included, append to patient_allergies
      if (newAllergy && newAllergy.allergen?.trim()) {
        await conn.query(
          `INSERT INTO patient_allergies (hospital_id, patient_id, allergen, severity, reaction, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            currentPatient.hospital_id,
            id,
            newAllergy.allergen.trim(),
            ['MILD', 'MODERATE', 'SEVERE'].includes(newAllergy.severity) ? newAllergy.severity : 'MODERATE',
            newAllergy.reaction?.trim() || null,
            req.user.id,
          ]
        );
      }

      // 5. Preserve clinical history: If a new chronic condition is included, append to patient_chronic_conditions
      if (newChronicCondition && newChronicCondition.conditionName?.trim()) {
        await conn.query(
          `INSERT INTO patient_chronic_conditions (hospital_id, patient_id, condition_name, diagnosed_year, notes, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            currentPatient.hospital_id,
            id,
            newChronicCondition.conditionName.trim(),
            newChronicCondition.diagnosedYear?.trim() || null,
            newChronicCondition.notes?.trim() || null,
            req.user.id,
          ]
        );
      }

      await conn.commit();

      // 6. Audit log
      await logActivity(pool, {
        hospitalId: currentPatient.hospital_id,
        userId: req.user.id,
        action: 'UPDATE_PATIENT',
        entityType: 'PATIENT',
        entityId: id,
        details: { uhid: currentPatient.uhid, name: `${fName} ${lName}` },
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      });

      // 7. Return updated patient
      const [updatedRows] = await pool.query(
        `SELECT p.*, CONCAT(p.first_name, ' ', p.last_name) AS full_name 
         FROM patients p WHERE p.id = ?`,
        [id]
      );

      return res.status(200).json({
        success: true,
        data: updatedRows[0],
        message: 'Patient profile updated successfully',
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('[Update Patient Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update patient profile' });
  }
}

/**
 * PUT /api/patients/me
 * Update own profile for currently logged-in patient.
 */
export async function updatePatientMe(req, res) {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }

    req.params.id = rows[0].id;
    return updatePatient(req, res);
  } catch (error) {
    console.error('[Update Patient Me Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
}

/**
 * POST /api/patients/:id/allergies
 * Append an allergy record (preserves historical allergy entries).
 */
export async function addPatientAllergy(req, res) {
  try {
    const { id } = req.params;
    const { allergen, severity = 'MODERATE', reaction } = req.body;

    if (!allergen || !allergen.trim()) {
      return res.status(400).json({ success: false, message: 'Allergen name is required' });
    }

    const pool = getDbPool();
    const [patRows] = await pool.query('SELECT id, hospital_id FROM patients WHERE id = ?', [id]);
    if (patRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const patient = patRows[0];
    if (req.user.role !== 'PATIENT' && patient.hospital_id !== req.user.hospitalId) {
      return res.status(404).json({ success: false, message: 'Patient not found in your hospital' });
    }

    const [result] = await pool.query(
      `INSERT INTO patient_allergies (hospital_id, patient_id, allergen, severity, reaction, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        patient.hospital_id,
        id,
        allergen.trim(),
        ['MILD', 'MODERATE', 'SEVERE'].includes(severity.toUpperCase()) ? severity.toUpperCase() : 'MODERATE',
        reaction?.trim() || null,
        req.user.id,
      ]
    );

    return res.status(201).json({
      success: true,
      data: { id: result.insertId, allergen: allergen.trim(), severity },
      message: 'Allergy recorded successfully',
    });
  } catch (error) {
    console.error('[Add Patient Allergy Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to record allergy' });
  }
}
