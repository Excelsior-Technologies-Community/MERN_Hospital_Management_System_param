import { getDbPool } from '../database/connection.js';
import { logActivity } from '../utils/audit.util.js';
import { triggerPharmacyPurchaseEmail } from '../services/email/email.service.js';

/**
 * Helper to generate a unique pharmacy bill number per hospital
 * Format: [HOSPITAL_CODE]-PB-YYYY-XXXXX
 */
async function generatePharmacyBillNumber(conn, hospitalId) {
  const [hospRows] = await conn.query('SELECT code FROM hospitals WHERE id = ?', [hospitalId]);
  const hospCode = hospRows.length > 0 && hospRows[0].code ? hospRows[0].code : 'HOSP';
  const year = new Date().getFullYear();
  const prefix = `${hospCode}-PB-${year}-`;

  const [countRows] = await conn.query(
    'SELECT COUNT(*) AS total FROM pharmacy_bills WHERE hospital_id = ? AND bill_number LIKE ?',
    [hospitalId, `${prefix}%`]
  );

  let seq = (countRows[0]?.total || 0) + 1;
  let candidate = `${prefix}${String(seq).padStart(5, '0')}`;

  let [existing] = await conn.query(
    'SELECT id FROM pharmacy_bills WHERE hospital_id = ? AND bill_number = ?',
    [hospitalId, candidate]
  );

  while (existing.length > 0) {
    seq++;
    candidate = `${prefix}${String(seq).padStart(5, '0')}`;
    [existing] = await conn.query(
      'SELECT id FROM pharmacy_bills WHERE hospital_id = ? AND bill_number = ?',
      [hospitalId, candidate]
    );
  }

  return candidate;
}

/**
 * Helper to enforce role-based access for staff members.
 * Only staff with PHARMACIST designation can access pharmacy management.
 */
export async function isAuthorizedPharmacyStaff(pool, user) {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'HOSPITAL_ADMIN') return true;
  if (user.role !== 'STAFF') return false;

  const [rows] = await pool.query(
    `SELECT sp.staff_type, gd.code AS designation_code, gd.title AS global_designation_title, hd.title AS hospital_designation_title
     FROM hospital_staff_profiles sp
     LEFT JOIN hospital_designations hd ON sp.designation_id = hd.id
     LEFT JOIN global_designations gd ON hd.global_designation_id = gd.id
     WHERE sp.user_id = ?`,
    [user.id]
  );

  if (rows.length === 0) return false;
  const staff = rows[0];

  if (staff.staff_type === 'PHARMACIST') return true;
  if (['CHIEF_PHARMACIST', 'DISPENSING_PHARMACIST'].includes(staff.designation_code)) return true;
  if (staff.global_designation_title && staff.global_designation_title.toLowerCase().includes('pharmacist')) return true;
  if (staff.hospital_designation_title && staff.hospital_designation_title.toLowerCase().includes('pharmacist')) return true;

  return false;
}

/**
 * Helper to resolve hospital category ID from either hospital_medicine_categories or global_medicine_categories
 */
async function resolveHospitalCategoryId(conn, hospitalId, categoryIdOrGlobalId) {
  // 1. Check if categoryId directly matches hospital_medicine_categories
  const [hmc] = await conn.query(
    'SELECT id, is_active FROM hospital_medicine_categories WHERE id = ? AND hospital_id = ?',
    [categoryIdOrGlobalId, hospitalId]
  );
  if (hmc.length > 0) {
    if (!hmc[0].is_active) {
      const err = new Error('Selected medicine category is inactive');
      err.code = 'INACTIVE_CATEGORY';
      throw err;
    }
    return hmc[0].id;
  }

  // 2. Check if categoryId matches global_medicine_categories
  const [gmc] = await conn.query(
    'SELECT id, name, description, is_active FROM global_medicine_categories WHERE id = ?',
    [categoryIdOrGlobalId]
  );
  if (gmc.length > 0) {
    if (!gmc[0].is_active) {
      const err = new Error('Selected global medicine category is inactive');
      err.code = 'INACTIVE_CATEGORY';
      throw err;
    }

    // Check if hospital already has a mapped category for this global category
    const [existing] = await conn.query(
      'SELECT id, is_active FROM hospital_medicine_categories WHERE hospital_id = ? AND (global_category_id = ? OR category_name = ?)',
      [hospitalId, gmc[0].id, gmc[0].name]
    );
    if (existing.length > 0) {
      if (!existing[0].is_active) {
        const err = new Error('Selected medicine category is inactive in this hospital');
        err.code = 'INACTIVE_CATEGORY';
        throw err;
      }
      return existing[0].id;
    }

    // Auto-instantiate hospital category mapped to global category
    const [ins] = await conn.query(
      `INSERT INTO hospital_medicine_categories (hospital_id, global_category_id, category_name, description, is_active)
       VALUES (?, ?, ?, ?, 1)`,
      [hospitalId, gmc[0].id, gmc[0].name, gmc[0].description]
    );
    return ins.insertId;
  }

  const err = new Error('Invalid medicine category ID');
  err.code = 'INVALID_CATEGORY';
  throw err;
}

// ============================================================================
// 1. GLOBAL MEDICINE CATEGORIES (SUPER ADMIN)
// ============================================================================

/**
 * GET /api/pharmacy/master-categories
 * List global medicine categories.
 * Super Admin sees all (with filters). Other roles see active categories.
 */
export async function getMasterCategories(req, res) {
  try {
    const { search, status, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = [];
    let params = [];

    // Non-Super Admins can only view active categories
    if (req.user.role !== 'SUPER_ADMIN') {
      whereConditions.push('is_active = 1');
    } else if (status && status !== 'ALL') {
      whereConditions.push('is_active = ?');
      params.push(status === 'ACTIVE' ? 1 : 0);
    }

    if (search && search.trim()) {
      whereConditions.push('(code LIKE ? OR name LIKE ? OR description LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM global_medicine_categories ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [rows] = await pool.query(
      `SELECT * FROM global_medicine_categories
       ${whereClause}
       ORDER BY name ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        categories: rows,
        masterCategories: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Master Categories Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve medicine categories' });
  }
}

/**
 * POST /api/pharmacy/master-categories
 * Create a new global medicine category (Super Admin Only)
 */
export async function createMasterCategory(req, res) {
  try {
    const { code, name, description, isActive = true } = req.body;

    if (!code || !code.trim() || !name || !name.trim()) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_REQUIRED_FIELDS',
        message: 'Category code and name are required',
      });
    }

    const pool = getDbPool();

    // Check duplicate code
    const [existing] = await pool.query(
      'SELECT id FROM global_medicine_categories WHERE code = ?',
      [code.trim().toUpperCase()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_CATEGORY_CODE',
        message: `Category with code "${code.trim().toUpperCase()}" already exists`,
      });
    }

    const [result] = await pool.query(
      `INSERT INTO global_medicine_categories (code, name, description, is_active)
       VALUES (?, ?, ?, ?)`,
      [code.trim().toUpperCase(), name.trim(), description ? description.trim() : null, isActive ? 1 : 0]
    );

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: 'CREATE_MASTER_MEDICINE_CATEGORY',
      entityType: 'GLOBAL_MEDICINE_CATEGORY',
      entityId: result.insertId,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [createdRows] = await pool.query(
      'SELECT * FROM global_medicine_categories WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Medicine category created successfully',
      data: createdRows[0],
    });
  } catch (error) {
    console.error('[Create Master Category Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to create medicine category' });
  }
}

/**
 * GET /api/pharmacy/master-categories/:id
 * Retrieve a single global medicine category
 */
export async function getMasterCategoryById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [rows] = await pool.query('SELECT * FROM global_medicine_categories WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Medicine category not found' });
    }

    return res.status(200).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('[Get Master Category By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve medicine category' });
  }
}

/**
 * PUT /api/pharmacy/master-categories/:id
 * Update an existing global medicine category (Super Admin Only)
 */
export async function updateMasterCategory(req, res) {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;
    const pool = getDbPool();

    const [existing] = await pool.query('SELECT * FROM global_medicine_categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Medicine category not found' });
    }

    await pool.query(
      `UPDATE global_medicine_categories
       SET name = COALESCE(?, name),
           description = ?,
           is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        name ? name.trim() : null,
        description !== undefined ? (description ? description.trim() : null) : existing[0].description,
        isActive !== undefined ? (isActive ? 1 : 0) : null,
        id,
      ]
    );

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: 'UPDATE_MASTER_MEDICINE_CATEGORY',
      entityType: 'GLOBAL_MEDICINE_CATEGORY',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updatedRows] = await pool.query('SELECT * FROM global_medicine_categories WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Medicine category updated successfully',
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('[Update Master Category Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update medicine category' });
  }
}

/**
 * PATCH /api/pharmacy/master-categories/:id/status
 * Toggle active status of a global medicine category (Super Admin Only)
 */
export async function toggleMasterCategoryStatus(req, res) {
  try {
    const { id } = req.params;
    const { isActive, status } = req.body;
    const pool = getDbPool();

    const [existing] = await pool.query('SELECT * FROM global_medicine_categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Medicine category not found' });
    }

    let newStatus;
    if (isActive !== undefined) {
      newStatus = isActive ? 1 : 0;
    } else if (status !== undefined) {
      newStatus = status === 'ACTIVE' ? 1 : 0;
    } else {
      newStatus = existing[0].is_active ? 0 : 1;
    }

    await pool.query('UPDATE global_medicine_categories SET is_active = ? WHERE id = ?', [newStatus, id]);

    await logActivity(pool, {
      hospitalId: null,
      userId: req.user.id,
      action: newStatus ? 'ACTIVATE_MASTER_MEDICINE_CATEGORY' : 'DEACTIVATE_MASTER_MEDICINE_CATEGORY',
      entityType: 'GLOBAL_MEDICINE_CATEGORY',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Medicine category ${newStatus ? 'activated' : 'deactivated'} successfully`,
      data: { id: parseInt(id, 10), isActive: Boolean(newStatus) },
    });
  } catch (error) {
    console.error('[Toggle Master Category Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update medicine category status' });
  }
}

/**
 * GET /api/pharmacy/categories
 * Returns active categories available for medicine creation in current hospital
 */
export async function getAvailableCategories(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    // 1. Fetch active global categories
    const [globalRows] = await pool.query(
      'SELECT id, code, name, description, is_active FROM global_medicine_categories WHERE is_active = 1 ORDER BY name ASC'
    );

    // 2. Fetch hospital-specific categories if hospital context exists
    let hospitalRows = [];
    if (hospitalId) {
      [hospitalRows] = await pool.query(
        `SELECT hmc.id, hmc.category_name AS name, hmc.description, hmc.global_category_id, hmc.is_active
         FROM hospital_medicine_categories hmc
         WHERE hmc.hospital_id = ? AND hmc.is_active = 1
         ORDER BY hmc.category_name ASC`,
        [hospitalId]
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        globalCategories: globalRows,
        hospitalCategories: hospitalRows,
        categories: globalRows,
      },
    });
  } catch (error) {
    console.error('[Get Available Categories Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve available categories' });
  }
}

// ============================================================================
// 2. HOSPITAL MEDICINES & INVENTORY MANAGEMENT
// ============================================================================

/**
 * GET /api/pharmacy/medicines
 * Retrieve medicines catalog for current hospital with stock aggregation and filtering.
 */
export async function getHospitalMedicines(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { search, categoryId, status, lowStock, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['m.hospital_id = ?'];
    let params = [hospitalId];

    if (search && search.trim()) {
      whereConditions.push('(m.brand_name LIKE ? OR m.generic_name LIKE ? OR m.sku LIKE ? OR m.manufacturer LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    if (categoryId && categoryId !== 'ALL') {
      whereConditions.push('(m.category_id = ? OR hmc.global_category_id = ?)');
      params.push(categoryId, categoryId);
    }

    if (status && status !== 'ALL') {
      whereConditions.push('m.is_active = ?');
      params.push(status === 'ACTIVE' ? 1 : 0);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Count total unique medicines
    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT m.id) AS total
       FROM medicines m
       JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    let havingClause = '';
    if (lowStock === 'true' || lowStock === true) {
      havingClause = 'HAVING total_stock <= m.reorder_level';
    }

    const [rows] = await pool.query(
      `SELECT 
        m.id,
        m.hospital_id,
        m.category_id,
        m.sku,
        m.brand_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        m.manufacturer,
        m.reorder_level,
        m.is_active,
        m.created_at,
        m.updated_at,
        hmc.category_name,
        COALESCE(SUM(mi.quantity_in_stock), 0) AS total_stock,
        COUNT(DISTINCT mi.id) AS batch_count,
        MIN(CASE WHEN mi.quantity_in_stock > 0 AND mi.expiry_date > CURDATE() THEN mi.expiry_date END) AS earliest_expiry,
        COALESCE(MAX(mi.unit_price), 0.00) AS unit_price,
        COALESCE(MAX(mi.purchase_price), 0.00) AS purchase_price
       FROM medicines m
       JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
       LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id
       ${whereClause}
       GROUP BY m.id, m.hospital_id, m.category_id, m.sku, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.manufacturer, m.reorder_level, m.is_active, m.created_at, m.updated_at, hmc.category_name
       ${havingClause}
       ORDER BY m.brand_name ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        medicines: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Hospital Medicines Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve hospital medicines' });
  }
}

/**
 * GET /api/pharmacy/medicines/:id
 * Retrieve a single medicine with its inventory batches and recent transactions.
 */
export async function getMedicineById(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT 
        m.*,
        hmc.category_name,
        hmc.global_category_id,
        COALESCE(SUM(mi.quantity_in_stock), 0) AS total_stock
       FROM medicines m
       JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
       LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id
       WHERE m.id = ?
       GROUP BY m.id, hmc.category_name, hmc.global_category_id`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Medicine not found' });
    }

    const medicine = rows[0];

    // Hospital tenant isolation
    if (hospitalId && medicine.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Medicine not found in your hospital' });
    }

    // Fetch batches
    const [batches] = await pool.query(
      `SELECT * FROM medicine_inventory
       WHERE medicine_id = ?
       ORDER BY expiry_date ASC`,
      [id]
    );

    // Fetch recent stock movements
    const [transactions] = await pool.query(
      `SELECT mst.*, u.first_name, u.last_name
       FROM medicine_stock_transactions mst
       LEFT JOIN users u ON mst.performed_by = u.id
       WHERE mst.medicine_id = ?
       ORDER BY mst.created_at DESC
       LIMIT 20`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...medicine,
        batches,
        transactions,
      },
    });
  } catch (error) {
    console.error('[Get Medicine By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve medicine details' });
  }
}

/**
 * POST /api/pharmacy/medicines
 * Add a new medicine and its initial batch to hospital inventory.
 */
export async function createMedicine(req, res) {
  let conn = null;
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      brandName,
      genericName,
      categoryId,
      sku,
      strength,
      dosageForm,
      manufacturer,
      reorderLevel = 10,
      isActive = true,
      // Initial batch fields
      batchNumber,
      expiryDate,
      purchasePrice = 0.00,
      sellingPrice,
      unitPrice,
      quantity = 0,
      initialQuantity,
    } = req.body;

    const bName = (brandName || req.body.brand_name || '').toString().trim();
    const gName = (genericName || req.body.generic_name || '').toString().trim();
    const cId = categoryId || req.body.category_id;
    const str = (strength || '').toString().trim();
    const dForm = (dosageForm || req.body.dosage_form || 'Tablet').toString().trim();
    const bNum = (batchNumber || req.body.batch_number || '').toString().trim();
    const expDate = expiryDate || req.body.expiry_date;
    const sPrice = parseFloat(sellingPrice !== undefined ? sellingPrice : (unitPrice !== undefined ? unitPrice : req.body.unit_price));
    const pPrice = parseFloat(purchasePrice !== undefined ? purchasePrice : req.body.purchase_price || 0.00);
    const qty = parseInt(quantity !== undefined ? quantity : (initialQuantity !== undefined ? initialQuantity : 0), 10);

    if (!bName || !gName || !cId || !str || !dForm) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_REQUIRED_FIELDS',
        message: 'Brand name, generic name, category, strength, and dosage form are required',
      });
    }

    if (!bNum || !expDate) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_BATCH_INFO',
        message: 'Initial batch number and expiry date are required',
      });
    }

    if (isNaN(sPrice) || sPrice <= 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PRICE',
        message: 'Selling price / unit price must be a valid number greater than zero',
      });
    }

    if (isNaN(qty) || qty < 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QUANTITY',
        message: 'Quantity must be zero or a positive integer',
      });
    }

    // Validate expiry date is in the future
    const expObj = new Date(expDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(expObj.getTime()) || expObj <= today) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EXPIRY_DATE',
        message: 'Expiry date must be a valid future date',
      });
    }

    const pool = getDbPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Resolve category
    const resolvedCatId = await resolveHospitalCategoryId(conn, hospitalId, cId);

    // Auto-generate SKU if not provided
    let medSku = (sku || '').toString().trim().toUpperCase();
    if (!medSku) {
      const rand = Math.floor(1000 + Math.random() * 9000);
      medSku = `MED-${hospitalId}-${Date.now().toString().slice(-4)}${rand}`;
    }

    // Check duplicate SKU
    const [dupSku] = await conn.query(
      'SELECT id FROM medicines WHERE hospital_id = ? AND sku = ?',
      [hospitalId, medSku]
    );

    if (dupSku.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_SKU',
        message: `A medicine with SKU "${medSku}" already exists in this hospital`,
      });
    }

    // Insert into medicines
    const [medResult] = await conn.query(
      `INSERT INTO medicines
       (hospital_id, category_id, sku, brand_name, generic_name, strength, dosage_form, manufacturer, reorder_level, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        resolvedCatId,
        medSku,
        bName,
        gName,
        str,
        dForm,
        manufacturer ? manufacturer.trim() : null,
        parseInt(reorderLevel, 10) || 10,
        isActive ? 1 : 0,
      ]
    );

    const medicineId = medResult.insertId;

    // Insert initial batch into medicine_inventory
    const [invResult] = await conn.query(
      `INSERT INTO medicine_inventory
       (hospital_id, medicine_id, batch_number, expiry_date, purchase_price, unit_price, quantity_in_stock)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        medicineId,
        bNum,
        expDate,
        isNaN(pPrice) ? 0.00 : pPrice,
        sPrice,
        qty,
      ]
    );

    const inventoryId = invResult.insertId;

    // Record initial stock transaction
    if (qty > 0) {
      await conn.query(
        `INSERT INTO medicine_stock_transactions
         (hospital_id, medicine_id, inventory_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, performed_by, notes)
         VALUES (?, ?, ?, 'INITIAL_STOCK', ?, 0, ?, 'MANUAL_ENTRY', NULL, ?, 'Initial inventory stock batch')`,
        [hospitalId, medicineId, inventoryId, qty, qty, req.user.id]
      );
    }

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'CREATE_HOSPITAL_MEDICINE',
      entityType: 'MEDICINE',
      entityId: medicineId,
      details: { brandName: bName, sku: medSku, initialStock: qty, batchNumber: bNum },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [createdMedicine] = await pool.query(
      `SELECT m.*, hmc.category_name, mi.batch_number, mi.expiry_date, mi.unit_price, mi.quantity_in_stock
       FROM medicines m
       JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
       JOIN medicine_inventory mi ON m.id = mi.medicine_id
       WHERE m.id = ?`,
      [medicineId]
    );

    return res.status(201).json({
      success: true,
      message: 'Medicine added to hospital inventory successfully',
      data: createdMedicine[0],
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create Medicine Error]:', error);
    if (error.code === 'INACTIVE_CATEGORY') {
      return res.status(400).json({ success: false, code: 'INACTIVE_CATEGORY', message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to add medicine' });
  } finally {
    if (conn) conn.release();
  }
}

/**
 * PUT /api/pharmacy/medicines/:id
 * Update medicine details
 */
export async function updateMedicine(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const {
      brandName,
      genericName,
      categoryId,
      strength,
      dosageForm,
      manufacturer,
      reorderLevel,
      isActive,
    } = req.body;

    const pool = getDbPool();

    const [existing] = await pool.query(
      'SELECT * FROM medicines WHERE id = ?',
      [id]
    );

    if (existing.length === 0 || (hospitalId && existing[0].hospital_id !== hospitalId)) {
      return res.status(404).json({ success: false, message: 'Medicine not found in your hospital' });
    }

    let resolvedCatId = existing[0].category_id;
    if (categoryId && categoryId !== existing[0].category_id) {
      resolvedCatId = await resolveHospitalCategoryId(pool, hospitalId, categoryId);
    }

    await pool.query(
      `UPDATE medicines
       SET brand_name = COALESCE(?, brand_name),
           generic_name = COALESCE(?, generic_name),
           category_id = ?,
           strength = COALESCE(?, strength),
           dosage_form = COALESCE(?, dosage_form),
           manufacturer = ?,
           reorder_level = COALESCE(?, reorder_level),
           is_active = COALESCE(?, is_active),
           updated_at = NOW()
       WHERE id = ?`,
      [
        brandName ? brandName.trim() : null,
        genericName ? genericName.trim() : null,
        resolvedCatId,
        strength ? strength.trim() : null,
        dosageForm ? dosageForm.trim() : null,
        manufacturer !== undefined ? (manufacturer ? manufacturer.trim() : null) : existing[0].manufacturer,
        reorderLevel !== undefined ? parseInt(reorderLevel, 10) : null,
        isActive !== undefined ? (isActive ? 1 : 0) : null,
        id,
      ]
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'UPDATE_HOSPITAL_MEDICINE',
      entityType: 'MEDICINE',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updatedRows] = await pool.query('SELECT * FROM medicines WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Medicine updated successfully',
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('[Update Medicine Error]:', error);
    if (error.code === 'INACTIVE_CATEGORY') {
      return res.status(400).json({ success: false, code: 'INACTIVE_CATEGORY', message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to update medicine' });
  }
}

/**
 * PATCH /api/pharmacy/medicines/:id/status
 * Toggle active status of a hospital medicine
 */
export async function toggleMedicineStatus(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const { isActive, status } = req.body;
    const pool = getDbPool();

    const [existing] = await pool.query('SELECT * FROM medicines WHERE id = ?', [id]);
    if (existing.length === 0 || (hospitalId && existing[0].hospital_id !== hospitalId)) {
      return res.status(404).json({ success: false, message: 'Medicine not found in your hospital' });
    }

    let newStatus;
    if (isActive !== undefined) {
      newStatus = isActive ? 1 : 0;
    } else if (status !== undefined) {
      newStatus = status === 'ACTIVE' ? 1 : 0;
    } else {
      newStatus = existing[0].is_active ? 0 : 1;
    }

    await pool.query('UPDATE medicines SET is_active = ?, updated_at = NOW() WHERE id = ?', [newStatus, id]);

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: newStatus ? 'ACTIVATE_MEDICINE' : 'DEACTIVATE_MEDICINE',
      entityType: 'MEDICINE',
      entityId: id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Medicine ${newStatus ? 'activated' : 'deactivated'} successfully`,
      data: { id: parseInt(id, 10), isActive: Boolean(newStatus) },
    });
  } catch (error) {
    console.error('[Toggle Medicine Status Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to update medicine status' });
  }
}

/**
 * POST /api/pharmacy/medicines/:id/batches
 * Add a new inventory batch or restock a medicine
 */
export async function addMedicineBatch(req, res) {
  let conn = null;
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const {
      batchNumber,
      expiryDate,
      purchasePrice = 0.00,
      unitPrice,
      sellingPrice,
      quantity,
    } = req.body;

    const bNum = (batchNumber || '').toString().trim();
    const sPrice = parseFloat(sellingPrice !== undefined ? sellingPrice : (unitPrice !== undefined ? unitPrice : 0));
    const pPrice = parseFloat(purchasePrice || 0);
    const qty = parseInt(quantity, 10);

    if (!bNum || !expiryDate) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_REQUIRED_FIELDS',
        message: 'Batch number and expiry date are required',
      });
    }

    if (isNaN(sPrice) || sPrice <= 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PRICE',
        message: 'Selling price / unit price must be greater than zero',
      });
    }

    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QUANTITY',
        message: 'Restock quantity must be an integer greater than zero',
      });
    }

    const expObj = new Date(expiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(expObj.getTime()) || expObj <= today) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EXPIRY_DATE',
        message: 'Expiry date must be a valid future date',
      });
    }

    const pool = getDbPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [medRows] = await conn.query('SELECT * FROM medicines WHERE id = ?', [id]);
    if (medRows.length === 0 || (hospitalId && medRows[0].hospital_id !== hospitalId)) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Medicine not found in your hospital' });
    }

    // Check if batch number already exists for this medicine
    const [existingBatch] = await conn.query(
      'SELECT * FROM medicine_inventory WHERE medicine_id = ? AND batch_number = ?',
      [id, bNum]
    );

    let batchId;
    let qtyBefore = 0;
    let qtyAfter = qty;

    if (existingBatch.length > 0) {
      batchId = existingBatch[0].id;
      qtyBefore = existingBatch[0].quantity_in_stock;
      qtyAfter = qtyBefore + qty;

      await conn.query(
        `UPDATE medicine_inventory
         SET quantity_in_stock = quantity_in_stock + ?,
             unit_price = ?,
             purchase_price = ?,
             expiry_date = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [qty, sPrice, pPrice, expiryDate, batchId]
      );
    } else {
      const [ins] = await conn.query(
        `INSERT INTO medicine_inventory
         (hospital_id, medicine_id, batch_number, expiry_date, purchase_price, unit_price, quantity_in_stock)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [hospitalId, id, bNum, expiryDate, pPrice, sPrice, qty]
      );
      batchId = ins.insertId;
    }

    // Record stock transaction
    await conn.query(
      `INSERT INTO medicine_stock_transactions
       (hospital_id, medicine_id, inventory_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, performed_by, notes)
       VALUES (?, ?, ?, 'RESTOCK', ?, ?, ?, 'MANUAL_ENTRY', NULL, ?, ?)`,
      [
        hospitalId,
        id,
        batchId,
        qty,
        qtyBefore,
        qtyAfter,
        req.user.id,
        `Restocked ${qty} units for batch ${bNum}`,
      ]
    );

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'RESTOCK_MEDICINE_BATCH',
      entityType: 'MEDICINE_INVENTORY',
      entityId: batchId,
      details: { medicineId: id, batchNumber: bNum, quantityAdded: qty, newTotal: qtyAfter },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [updatedBatch] = await pool.query('SELECT * FROM medicine_inventory WHERE id = ?', [batchId]);

    return res.status(201).json({
      success: true,
      message: `Batch ${bNum} stocked successfully (${qty} units added)`,
      data: updatedBatch[0],
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Add Medicine Batch Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to add inventory batch' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 3. PHARMACY WORKSPACE: PRESCRIPTION QUEUE & BILLING
// ============================================================================

/**
 * GET /api/pharmacy/prescriptions
 * Retrieve prescriptions awaiting dispensing or pharmacy processing.
 */
export async function getPharmacyPrescriptions(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { status, search, date, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['rx.hospital_id = ?'];
    let params = [hospitalId];

    if (status && status !== 'ALL') {
      whereConditions.push('rx.status = ?');
      params.push(status);
    }

    if (date) {
      whereConditions.push('rx.prescription_date = ?');
      params.push(date);
    }

    if (search && search.trim()) {
      whereConditions.push(
        '(p.uhid LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ? OR a.token_number = ? OR rx.id = ?)'
      );
      const term = `%${search.trim()}%`;
      const num = parseInt(search.trim(), 10) || 0;
      params.push(term, term, num, num);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT rx.id) AS total
       FROM prescriptions rx
       JOIN patients p ON rx.patient_id = p.id
       LEFT JOIN appointments a ON rx.appointment_id = a.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [rows] = await pool.query(
      `SELECT 
        rx.id,
        rx.hospital_id,
        rx.patient_id,
        rx.doctor_id,
        rx.appointment_id,
        rx.consultation_id,
        rx.prescription_date,
        rx.status AS prescription_status,
        rx.diagnosis,
        rx.clinical_notes,
        rx.created_at,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.phone AS patient_phone,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        a.token_number,
        COUNT(DISTINCT rxi.id) AS item_count,
        pb.id AS pharmacy_bill_id,
        pb.bill_number,
        pb.payment_status AS bill_payment_status,
        pb.net_amount AS bill_amount
       FROM prescriptions rx
       JOIN patients p ON rx.patient_id = p.id
       JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN appointments a ON rx.appointment_id = a.id
       LEFT JOIN prescription_items rxi ON rx.id = rxi.prescription_id
       LEFT JOIN pharmacy_bills pb ON rx.id = pb.prescription_id
       ${whereClause}
       GROUP BY rx.id, pb.id, pb.bill_number, pb.payment_status, pb.net_amount
       ORDER BY rx.prescription_date DESC, rx.id DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        prescriptions: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Prescriptions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve prescription queue' });
  }
}

/**
 * GET /api/pharmacy/prescriptions/:id
 * Retrieve single prescription with detailed items, stock availability, and batch options.
 */
export async function getPharmacyPrescriptionById(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    const [rxRows] = await pool.query(
      `SELECT 
        rx.*,
        p.uhid AS patient_uhid,
        p.user_id AS patient_user_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.phone AS patient_phone,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        a.token_number,
        a.appointment_date,
        a.appointment_time
       FROM prescriptions rx
       JOIN patients p ON rx.patient_id = p.id
       JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN appointments a ON rx.appointment_id = a.id
       WHERE rx.id = ?`,
      [id]
    );

    if (rxRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Prescription not found' });
    }

    const prescription = rxRows[0];

    // Hospital tenant isolation
    if (hospitalId && prescription.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Prescription not found in your hospital' });
    }

    // Staff designation check
    if (req.user.role === 'STAFF') {
      const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
      if (!isPharm) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STAFF_DESIGNATION',
          message: 'Staff member must have PHARMACIST designation to access pharmacy prescriptions',
        });
      }
    }

    // Patient access check
    if (req.user.role === 'PATIENT' && prescription.patient_user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only view your own prescriptions' });
    }

    // Fetch prescribed items
    const [items] = await pool.query(
      `SELECT 
        rxi.*,
        m.brand_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        m.is_active AS is_medicine_active,
        hmc.category_name,
        COALESCE(SUM(CASE WHEN mi.expiry_date > CURDATE() AND mi.quantity_in_stock > 0 THEN mi.quantity_in_stock ELSE 0 END), 0) AS available_stock,
        COALESCE(MAX(mi.unit_price), 0.00) AS default_unit_price
       FROM prescription_items rxi
       JOIN medicines m ON rxi.medicine_id = m.id
       JOIN hospital_medicine_categories hmc ON m.category_id = hmc.id
       LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id
       WHERE rxi.prescription_id = ?
       GROUP BY rxi.id, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.is_active, hmc.category_name`,
      [id]
    );

    // For each item, attach available valid inventory batches
    for (const item of items) {
      const [batches] = await pool.query(
        `SELECT id, batch_number, expiry_date, unit_price, purchase_price, quantity_in_stock
         FROM medicine_inventory
         WHERE medicine_id = ? AND expiry_date > CURDATE() AND quantity_in_stock > 0
         ORDER BY expiry_date ASC`,
        [item.medicine_id]
      );
      item.batches = batches;
      item.hasSufficientStock = item.available_stock >= item.total_quantity;
    }

    // Fetch associated pharmacy bill if one exists
    const [bills] = await pool.query(
      `SELECT * FROM pharmacy_bills WHERE prescription_id = ? ORDER BY id DESC LIMIT 1`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...prescription,
        items,
        bill: bills.length > 0 ? bills[0] : null,
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Prescription By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve prescription details' });
  }
}

/**
 * POST /api/pharmacy/bills
 * Generate a pharmacy bill from a prescription or for a patient.
 * Optionally dispenses immediately if paymentStatus is COMPLETED.
 */
export async function createPharmacyBill(req, res) {
  let conn = null;
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const {
      prescriptionId,
      patientId,
      items,
      discountAmount = 0.00,
      taxAmount = 0.00,
      paymentMethod = 'CASH',
      paymentStatus = 'PENDING',
      dispenseNow = false,
      notes,
    } = req.body;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_PATIENT',
        message: 'Patient ID is required to generate pharmacy bill',
      });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_ITEMS',
        message: 'At least one medicine item must be selected for billing',
      });
    }

    const validPaymentMethods = ['CASH', 'UPI_GPAY', 'CARD', 'RAZORPAY', 'OTHER'];
    const resolvedPaymentMethod = paymentMethod || 'CASH';
    if (!validPaymentMethods.includes(resolvedPaymentMethod)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_METHOD',
        message: `Payment method must be one of: ${validPaymentMethods.join(', ')}`,
      });
    }

    const pool = getDbPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Verify patient
    const [patientRows] = await conn.query('SELECT * FROM patients WHERE id = ?', [patientId]);
    if (patientRows.length === 0 || patientRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Patient not found in your hospital' });
    }

    // Verify prescription if provided
    let prescription = null;
    if (prescriptionId) {
      const [rxRows] = await conn.query('SELECT * FROM prescriptions WHERE id = ?', [prescriptionId]);
      if (rxRows.length === 0 || rxRows[0].hospital_id !== hospitalId) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Prescription not found in your hospital' });
      }
      prescription = rxRows[0];

      if (prescription.status === 'CANCELLED') {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'PRESCRIPTION_CANCELLED',
          message: 'Cannot generate pharmacy bill for a cancelled prescription',
        });
      }

      // Check if duplicate bill already exists for this prescription
      const [existingBill] = await conn.query(
        'SELECT id, bill_number, payment_status FROM pharmacy_bills WHERE prescription_id = ? AND payment_status != "CANCELLED"',
        [prescriptionId]
      );
      if (existingBill.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_BILL',
          message: `A pharmacy bill (${existingBill[0].bill_number}) has already been generated for this prescription`,
          data: { billId: existingBill[0].id, billNumber: existingBill[0].bill_number },
        });
      }
    }

    // Validate each item and calculate subtotal
    let subtotal = 0.00;
    const validatedBillItems = [];

    for (const item of items) {
      const medicineId = item.medicineId || item.medicine_id;
      const inventoryId = item.inventoryId || item.inventory_id;
      const quantity = parseInt(item.quantity, 10);

      if (!medicineId || !inventoryId || isNaN(quantity) || quantity <= 0) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INVALID_ITEM',
          message: 'Each item must have a valid medicineId, inventoryId, and positive quantity',
        });
      }

      // Fetch batch and medicine details with lock
      const [batchRows] = await conn.query(
        `SELECT mi.*, m.brand_name, m.is_active AS is_medicine_active
         FROM medicine_inventory mi
         JOIN medicines m ON mi.medicine_id = m.id
         WHERE mi.id = ? AND mi.medicine_id = ? AND mi.hospital_id = ?
         FOR UPDATE`,
        [inventoryId, medicineId, hospitalId]
      );

      if (batchRows.length === 0) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'BATCH_NOT_FOUND',
          message: `Inventory batch #${inventoryId} not found for medicine #${medicineId}`,
        });
      }

      const batch = batchRows[0];

      if (!batch.is_medicine_active) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INACTIVE_MEDICINE',
          message: `Medicine "${batch.brand_name}" is currently inactive and cannot be billed`,
        });
      }

      // Check expiry date
      const expDate = new Date(batch.expiry_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (expDate <= today) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'EXPIRED_MEDICINE',
          message: `Batch "${batch.batch_number}" of medicine "${batch.brand_name}" has expired on ${batch.expiry_date.toISOString().split('T')[0]} and cannot be dispensed`,
        });
      }

      // Check available quantity
      if (batch.quantity_in_stock < quantity) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INSUFFICIENT_STOCK',
          message: `Insufficient stock for "${batch.brand_name}" (Batch ${batch.batch_number}). Available: ${batch.quantity_in_stock}, Requested: ${quantity}`,
        });
      }

      const unitPrice = parseFloat(item.unitPrice !== undefined ? item.unitPrice : batch.unit_price);
      const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
      subtotal += lineTotal;

      validatedBillItems.push({
        medicineId,
        inventoryId,
        batchNumber: batch.batch_number,
        brandName: batch.brand_name,
        quantity,
        unitPrice,
        totalPrice: lineTotal,
        currentStock: batch.quantity_in_stock,
      });
    }

    const discount = Math.max(0, parseFloat(discountAmount) || 0.00);
    const tax = Math.max(0, parseFloat(taxAmount) || 0.00);
    const netAmount = Math.max(0, Math.round((subtotal - discount + tax) * 100) / 100);

    const billNumber = await generatePharmacyBillNumber(conn, hospitalId);
    const isCompletedPayment = paymentStatus === 'COMPLETED';
    const shouldDispense = isCompletedPayment && (dispenseNow === true || dispenseNow === 'true');

    // Insert into pharmacy_bills
    const [billResult] = await conn.query(
      `INSERT INTO pharmacy_bills
       (hospital_id, patient_id, prescription_id, bill_number, bill_date,
        subtotal, discount_amount, tax_amount, net_amount, payment_status,
        payment_method, dispensed_at, dispensed_by, created_by)
       VALUES (?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId,
        patientId,
        prescriptionId || null,
        billNumber,
        subtotal,
        discount,
        tax,
        netAmount,
        paymentStatus,
        resolvedPaymentMethod,
        shouldDispense ? new Date() : null,
        shouldDispense ? req.user.id : null,
        req.user.id,
      ]
    );

    const pharmacyBillId = billResult.insertId;

    // Insert line items
    for (const item of validatedBillItems) {
      await conn.query(
        `INSERT INTO pharmacy_bill_items
         (pharmacy_bill_id, medicine_id, inventory_id, quantity, unit_price, total_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          pharmacyBillId,
          item.medicineId,
          item.inventoryId,
          item.quantity,
          item.unitPrice,
          item.totalPrice,
        ]
      );
    }

    // If payment is completed, record payment
    if (isCompletedPayment) {
      await conn.query(
        `INSERT INTO pharmacy_payments
         (hospital_id, pharmacy_bill_id, amount_paid, payment_method, transaction_reference, paid_at, received_by)
         VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
        [
          hospitalId,
          pharmacyBillId,
          netAmount,
          resolvedPaymentMethod,
          `PAY-${billNumber}`,
          req.user.id,
        ]
      );

      // If dispensing now, deduct stock
      if (shouldDispense) {
        for (const item of validatedBillItems) {
          const newStock = item.currentStock - item.quantity;
          await conn.query(
            `UPDATE medicine_inventory
             SET quantity_in_stock = quantity_in_stock - ?, updated_at = NOW()
             WHERE id = ?`,
            [item.quantity, item.inventoryId]
          );

          await conn.query(
            `INSERT INTO medicine_stock_transactions
             (hospital_id, medicine_id, inventory_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, performed_by, notes)
             VALUES (?, ?, ?, 'DISPENSED', ?, ?, ?, 'PHARMACY_BILL', ?, ?, ?)`,
            [
              hospitalId,
              item.medicineId,
              item.inventoryId,
              -item.quantity,
              item.currentStock,
              newStock,
              pharmacyBillId,
              req.user.id,
              `Dispensed for Bill #${billNumber}`,
            ]
          );
        }

        // Update prescription status to DISPENSED
        if (prescriptionId) {
          await conn.query(
            'UPDATE prescriptions SET status = "DISPENSED", updated_at = NOW() WHERE id = ?',
            [prescriptionId]
          );
        }
      }
    }

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'CREATE_PHARMACY_BILL',
      entityType: 'PHARMACY_BILL',
      entityId: pharmacyBillId,
      details: {
        billNumber,
        netAmount,
        paymentStatus,
        paymentMethod,
        itemCount: validatedBillItems.length,
        isDispensed: shouldDispense,
      },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(201).json({
      success: true,
      message: shouldDispense
        ? `Pharmacy bill ${billNumber} generated, paid, and medicines dispensed successfully`
        : `Pharmacy bill ${billNumber} generated successfully`,
      data: {
        id: pharmacyBillId,
        billId: pharmacyBillId,
        billNumber,
        subtotal,
        discountAmount: discount,
        taxAmount: tax,
        netAmount,
        paymentStatus,
        paymentMethod,
        isDispensed: shouldDispense,
        itemsCount: validatedBillItems.length,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create Pharmacy Bill Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to generate pharmacy bill' });
  } finally {
    if (conn) conn.release();
  }
}

/**
 * GET /api/pharmacy/bills
 * Retrieve list of pharmacy bills for current hospital.
 */
export async function getPharmacyBills(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { paymentStatus, search, date, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['pb.hospital_id = ?'];
    let params = [hospitalId];

    if (paymentStatus && paymentStatus !== 'ALL') {
      whereConditions.push('pb.payment_status = ?');
      params.push(paymentStatus);
    }

    if (date) {
      whereConditions.push('DATE(pb.bill_date) = ?');
      params.push(date);
    }

    if (search && search.trim()) {
      whereConditions.push('(pb.bill_number LIKE ? OR p.uhid LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [rows] = await pool.query(
      `SELECT 
        pb.*,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.phone AS patient_phone,
        CONCAT(u.first_name, ' ', u.last_name) AS billed_by_name,
        CONCAT(u_disp.first_name, ' ', u_disp.last_name) AS dispensed_by_name,
        COUNT(pbi.id) AS items_count
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       LEFT JOIN users u ON pb.created_by = u.id
       LEFT JOIN users u_disp ON pb.dispensed_by = u_disp.id
       LEFT JOIN pharmacy_bill_items pbi ON pb.id = pbi.pharmacy_bill_id
       ${whereClause}
       GROUP BY pb.id
       ORDER BY pb.bill_date DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        bills: rows,
        pharmacyBills: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Bills Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy bills' });
  }
}

/**
 * GET /api/pharmacy/bills/:id
 * Retrieve a single pharmacy bill with line items and payments.
 */
export async function getPharmacyBillById(req, res) {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    const [billRows] = await pool.query(
      `SELECT 
        pb.*,
        p.uhid AS patient_uhid,
        p.user_id AS patient_user_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.phone AS patient_phone,
        CONCAT(u.first_name, ' ', u.last_name) AS billed_by_name,
        CONCAT(u_disp.first_name, ' ', u_disp.last_name) AS dispensed_by_name,
        rx.prescription_date,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       LEFT JOIN users u ON pb.created_by = u.id
       LEFT JOIN users u_disp ON pb.dispensed_by = u_disp.id
       LEFT JOIN prescriptions rx ON pb.prescription_id = rx.id
       LEFT JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       LEFT JOIN users u_doc ON dp.user_id = u_doc.id
       WHERE pb.id = ?`,
      [id]
    );

    if (billRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found' });
    }

    const bill = billRows[0];

    // Hospital tenant isolation
    if (hospitalId && bill.hospital_id !== hospitalId) {
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found in your hospital' });
    }

    // Staff designation check
    if (req.user.role === 'STAFF') {
      const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
      if (!isPharm) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STAFF_DESIGNATION',
          message: 'Staff member must have PHARMACIST designation to access pharmacy bills',
        });
      }
    }

    // Patient access check
    if (req.user.role === 'PATIENT' && bill.patient_user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only view your own pharmacy bills' });
    }

    // Fetch items with batch details
    const [items] = await pool.query(
      `SELECT 
        pbi.*,
        m.brand_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        mi.batch_number,
        mi.expiry_date
       FROM pharmacy_bill_items pbi
       JOIN medicines m ON pbi.medicine_id = m.id
       JOIN medicine_inventory mi ON pbi.inventory_id = mi.id
       WHERE pbi.pharmacy_bill_id = ?`,
      [id]
    );

    // Fetch payments
    const [payments] = await pool.query(
      `SELECT pp.*, CONCAT(u.first_name, ' ', u.last_name) AS received_by_name
       FROM pharmacy_payments pp
       LEFT JOIN users u ON pp.received_by = u.id
       WHERE pp.pharmacy_bill_id = ?
       ORDER BY pp.paid_at ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        bill,
        ...bill,
        items,
        payments,
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Bill By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy bill details' });
  }
}

/**
 * POST /api/pharmacy/bills/:id/payments
 * Record payment for a pending pharmacy bill and dispense medicines.
 */
export async function recordBillPayment(req, res) {
  let conn = null;
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const {
      amountPaid,
      paymentMethod = 'CASH',
      transactionReference,
    } = req.body;

    const validPaymentMethods = ['CASH', 'UPI_GPAY', 'CARD', 'RAZORPAY', 'OTHER'];
    const resolvedPaymentMethod = paymentMethod || 'CASH';
    if (!validPaymentMethods.includes(resolvedPaymentMethod)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_METHOD',
        message: `Payment method must be one of: ${validPaymentMethods.join(', ')}`,
      });
    }

    const pool = getDbPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [billRows] = await conn.query(
      'SELECT * FROM pharmacy_bills WHERE id = ? FOR UPDATE',
      [id]
    );

    if (billRows.length === 0 || (hospitalId && billRows[0].hospital_id !== hospitalId)) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found in your hospital' });
    }

    const bill = billRows[0];

    if (bill.payment_status === 'COMPLETED') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'ALREADY_PAID',
        message: 'This pharmacy bill has already been paid and completed',
      });
    }

    const payAmt = parseFloat(amountPaid !== undefined ? amountPaid : bill.net_amount);
    if (isNaN(payAmt) || payAmt <= 0) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'INVALID_AMOUNT',
        message: 'Payment amount must be greater than zero',
      });
    }

    // Fetch bill items to validate stock and deduct inventory
    const [billItems] = await conn.query(
      `SELECT pbi.*, mi.quantity_in_stock, mi.batch_number, m.brand_name
       FROM pharmacy_bill_items pbi
       JOIN medicine_inventory mi ON pbi.inventory_id = mi.id
       JOIN medicines m ON pbi.medicine_id = m.id
       WHERE pbi.pharmacy_bill_id = ?
       FOR UPDATE`,
      [id]
    );

    // Validate available stock before completing payment
    for (const item of billItems) {
      if (item.quantity_in_stock < item.quantity) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INSUFFICIENT_STOCK',
          message: `Cannot complete payment: Insufficient stock for "${item.brand_name}" (Batch ${item.batch_number}). Current stock: ${item.quantity_in_stock}, Required: ${item.quantity}`,
        });
      }
    }

    // 1. Record payment in pharmacy_payments
    await conn.query(
      `INSERT INTO pharmacy_payments
       (hospital_id, pharmacy_bill_id, amount_paid, payment_method, transaction_reference, paid_at, received_by)
       VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
      [
        hospitalId,
        id,
        payAmt,
        paymentMethod,
        transactionReference || `TXN-PB-${id}-${Date.now().toString().slice(-4)}`,
        req.user.id,
      ]
    );

    // 2. Update pharmacy_bills status to COMPLETED and set dispensing metadata
    await conn.query(
      `UPDATE pharmacy_bills
       SET payment_status = 'COMPLETED',
           payment_method = ?,
           dispensed_at = NOW(),
           dispensed_by = ?
       WHERE id = ?`,
      [paymentMethod, req.user.id, id]
    );

    // 3. Deduct stock from each batch and log stock transactions
    for (const item of billItems) {
      const newStock = item.quantity_in_stock - item.quantity;

      await conn.query(
        `UPDATE medicine_inventory
         SET quantity_in_stock = quantity_in_stock - ?, updated_at = NOW()
         WHERE id = ?`,
        [item.quantity, item.inventory_id]
      );

      await conn.query(
        `INSERT INTO medicine_stock_transactions
         (hospital_id, medicine_id, inventory_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, performed_by, notes)
         VALUES (?, ?, ?, 'DISPENSED', ?, ?, ?, 'PHARMACY_BILL', ?, ?, ?)`,
        [
          hospitalId,
          item.medicine_id,
          item.inventory_id,
          -item.quantity,
          item.quantity_in_stock,
          newStock,
          id,
          req.user.id,
          `Dispensed for Bill #${bill.bill_number}`,
        ]
      );
    }

    // 4. Update prescription status to DISPENSED if linked
    if (bill.prescription_id) {
      await conn.query(
        'UPDATE prescriptions SET status = "DISPENSED", updated_at = NOW() WHERE id = ?',
        [bill.prescription_id]
      );
    }

    await conn.commit();

    // Trigger Automated Email Notification for completed purchase
    triggerPharmacyPurchaseEmail(pool, id).catch((err) =>
      console.error('[Email Trigger Error - Pharmacy Purchase]:', err.message)
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'RECORD_PHARMACY_PAYMENT',
      entityType: 'PHARMACY_BILL',
      entityId: id,
      details: { billNumber: bill.bill_number, amountPaid: payAmt, paymentMethod },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Payment of ₹${payAmt.toFixed(2)} recorded and medicines dispensed successfully`,
      data: {
        id: parseInt(id, 10),
        billNumber: bill.bill_number,
        paymentStatus: 'COMPLETED',
        paymentMethod,
        amountPaid: payAmt,
        isDispensed: true,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Record Bill Payment Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to record pharmacy payment' });
  } finally {
    if (conn) conn.release();
  }
}

/**
 * POST /api/pharmacy/bills/:id/dispense
 * Explicit dispensing endpoint for already paid bills.
 */
export async function dispenseBill(req, res) {
  let conn = null;
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospitalId;
    const pool = getDbPool();

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [billRows] = await conn.query('SELECT * FROM pharmacy_bills WHERE id = ? FOR UPDATE', [id]);
    if (billRows.length === 0 || (hospitalId && billRows[0].hospital_id !== hospitalId)) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found in your hospital' });
    }

    const bill = billRows[0];

    if (bill.dispensed_at !== null) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'ALREADY_DISPENSED',
        message: 'Medicines for this pharmacy bill have already been dispensed',
      });
    }

    if (bill.payment_status !== 'COMPLETED') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        code: 'PAYMENT_REQUIRED',
        message: 'Payment must be completed before medicines can be dispensed',
      });
    }

    const [billItems] = await conn.query(
      `SELECT pbi.*, mi.quantity_in_stock, mi.batch_number, m.brand_name
       FROM pharmacy_bill_items pbi
       JOIN medicine_inventory mi ON pbi.inventory_id = mi.id
       JOIN medicines m ON pbi.medicine_id = m.id
       WHERE pbi.pharmacy_bill_id = ?
       FOR UPDATE`,
      [id]
    );

    for (const item of billItems) {
      if (item.quantity_in_stock < item.quantity) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          code: 'INSUFFICIENT_STOCK',
          message: `Insufficient stock for "${item.brand_name}". Available: ${item.quantity_in_stock}, Required: ${item.quantity}`,
        });
      }
    }

    for (const item of billItems) {
      const newStock = item.quantity_in_stock - item.quantity;
      await conn.query(
        'UPDATE medicine_inventory SET quantity_in_stock = quantity_in_stock - ?, updated_at = NOW() WHERE id = ?',
        [item.quantity, item.inventory_id]
      );

      await conn.query(
        `INSERT INTO medicine_stock_transactions
         (hospital_id, medicine_id, inventory_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, performed_by, notes)
         VALUES (?, ?, ?, 'DISPENSED', ?, ?, ?, 'PHARMACY_BILL', ?, ?, ?)`,
        [
          hospitalId,
          item.medicine_id,
          item.inventory_id,
          -item.quantity,
          item.quantity_in_stock,
          newStock,
          id,
          req.user.id,
          `Dispensed for Bill #${bill.bill_number}`,
        ]
      );
    }

    await conn.query(
      'UPDATE pharmacy_bills SET dispensed_at = NOW(), dispensed_by = ? WHERE id = ?',
      [req.user.id, id]
    );

    if (bill.prescription_id) {
      await conn.query(
        'UPDATE prescriptions SET status = "DISPENSED", updated_at = NOW() WHERE id = ?',
        [bill.prescription_id]
      );
    }

    await conn.commit();

    // Trigger Automated Email Notification for completed purchase
    triggerPharmacyPurchaseEmail(pool, id).catch((err) =>
      console.error('[Email Trigger Error - Pharmacy Purchase]:', err.message)
    );

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'DISPENSE_PHARMACY_BILL',
      entityType: 'PHARMACY_BILL',
      entityId: id,
      details: { billNumber: bill.bill_number },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return res.status(200).json({
      success: true,
      message: `Medicines for bill ${bill.bill_number} dispensed successfully`,
      data: { id: parseInt(id, 10), isDispensed: true },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Dispense Bill Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to dispense medicines' });
  } finally {
    if (conn) conn.release();
  }
}

// ============================================================================
// 4. STOCK TRANSACTIONS HISTORY
// ============================================================================

/**
 * GET /api/pharmacy/stock-transactions
 * Retrieve stock transaction history for hospital audit.
 */
export async function getStockTransactions(req, res) {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    const { medicineId, transactionType, page = 1, limit = 50 } = req.query;
    const pool = getDbPool();

    let whereConditions = ['mst.hospital_id = ?'];
    let params = [hospitalId];

    if (medicineId) {
      whereConditions.push('mst.medicine_id = ?');
      params.push(medicineId);
    }

    if (transactionType && transactionType !== 'ALL') {
      whereConditions.push('mst.transaction_type = ?');
      params.push(transactionType);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM medicine_stock_transactions mst ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [rows] = await pool.query(
      `SELECT 
        mst.*,
        m.brand_name,
        m.generic_name,
        mi.batch_number,
        CONCAT(u.first_name, ' ', u.last_name) AS performed_by_name
       FROM medicine_stock_transactions mst
       JOIN medicines m ON mst.medicine_id = m.id
       JOIN medicine_inventory mi ON mst.inventory_id = mi.id
       LEFT JOIN users u ON mst.performed_by = u.id
       ${whereClause}
       ORDER BY mst.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        transactions: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Stock Transactions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve stock transaction history' });
  }
}

// ============================================================================
// 5. PATIENT PORTAL PHARMACY ENDPOINTS
// ============================================================================

/**
 * GET /api/pharmacy/patient/my-prescriptions
 * Patient retrieves all their electronic prescriptions.
 */
export async function getPatientPrescriptions(req, res) {
  try {
    const pool = getDbPool();

    const [pRows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }
    const patientId = pRows[0].id;

    const [rows] = await pool.query(
      `SELECT 
        rx.*,
        h.name AS hospital_name,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        a.token_number,
        COUNT(rxi.id) AS item_count,
        pb.id AS pharmacy_bill_id,
        pb.bill_number,
        pb.payment_status AS bill_payment_status,
        pb.net_amount AS bill_net_amount
       FROM prescriptions rx
       JOIN hospitals h ON rx.hospital_id = h.id
       JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       LEFT JOIN appointments a ON rx.appointment_id = a.id
       LEFT JOIN prescription_items rxi ON rx.id = rxi.prescription_id
       LEFT JOIN pharmacy_bills pb ON rx.id = pb.prescription_id
       WHERE rx.patient_id = ?
       GROUP BY rx.id, pb.id, pb.bill_number, pb.payment_status, pb.net_amount
       ORDER BY rx.prescription_date DESC`,
      [patientId]
    );

    return res.status(200).json({
      success: true,
      data: {
        prescriptions: rows,
      },
    });
  } catch (error) {
    console.error('[Get Patient Prescriptions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve your prescriptions' });
  }
}

/**
 * GET /api/pharmacy/patient/my-bills
 * Patient retrieves their pharmacy billing history.
 */
export async function getPatientPharmacyBills(req, res) {
  try {
    const pool = getDbPool();

    const [pRows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }
    const patientId = pRows[0].id;

    const [rows] = await pool.query(
      `SELECT 
        pb.*,
        h.name AS hospital_name,
        COUNT(pbi.id) AS items_count
       FROM pharmacy_bills pb
       JOIN hospitals h ON pb.hospital_id = h.id
       LEFT JOIN pharmacy_bill_items pbi ON pb.id = pbi.pharmacy_bill_id
       WHERE pb.patient_id = ?
       GROUP BY pb.id
       ORDER BY pb.bill_date DESC`,
      [patientId]
    );

    return res.status(200).json({
      success: true,
      data: {
        bills: rows,
        pharmacyBills: rows,
      },
    });
  } catch (error) {
    console.error('[Get Patient Pharmacy Bills Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy bills' });
  }
}

/**
 * GET /api/pharmacy/patient/bills/:id
 * Patient retrieves receipt details for their pharmacy bill.
 */
export async function getPatientPharmacyBillById(req, res) {
  try {
    const { id } = req.params;
    const pool = getDbPool();

    const [pRows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }
    const patientId = pRows[0].id;

    const [billRows] = await pool.query(
      `SELECT 
        pb.*,
        h.name AS hospital_name,
        h.contact_phone AS hospital_phone,
        h.contact_email AS hospital_email,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        rx.prescription_date,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name
       FROM pharmacy_bills pb
       JOIN hospitals h ON pb.hospital_id = h.id
       JOIN patients p ON pb.patient_id = p.id
       LEFT JOIN prescriptions rx ON pb.prescription_id = rx.id
       LEFT JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       LEFT JOIN users u_doc ON dp.user_id = u_doc.id
       WHERE pb.id = ?`,
      [id]
    );

    if (billRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found' });
    }

    const bill = billRows[0];

    // Tenant / Patient isolation
    if (bill.patient_id !== patientId) {
      return res.status(403).json({ success: false, message: 'Access denied: You may only view your own pharmacy receipts' });
    }

    const [items] = await pool.query(
      `SELECT 
        pbi.*,
        m.brand_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        mi.batch_number,
        mi.expiry_date
       FROM pharmacy_bill_items pbi
       JOIN medicines m ON pbi.medicine_id = m.id
       JOIN medicine_inventory mi ON pbi.inventory_id = mi.id
       WHERE pbi.pharmacy_bill_id = ?`,
      [id]
    );

    const [payments] = await pool.query(
      `SELECT * FROM pharmacy_payments WHERE pharmacy_bill_id = ? ORDER BY paid_at ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        bill,
        ...bill,
        items,
        payments,
      },
    });
  } catch (error) {
    console.error('[Get Patient Bill By Id Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy receipt' });
  }
}

// ============================================================================
// 6. PHARMACY TRANSACTION HISTORY & DASHBOARD (TASK 19)
// ============================================================================

/**
 * GET /api/pharmacy/transactions
 * Retrieve detailed itemized pharmacy transactions with filters, search, and pagination.
 */
export async function getPharmacyTransactions(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.role === 'SUPER_ADMIN' 
      ? (req.query.hospitalId || req.user.hospitalId) 
      : req.user.hospitalId;

    if (!hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role verification: Staff must be Pharmacist
    if (req.user.role === 'STAFF') {
      const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
      if (!isPharm) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STAFF_DESIGNATION',
          message: 'Staff member must have PHARMACIST designation to view pharmacy transaction history',
        });
      }
    }

    const {
      search,
      billNumber,
      prescriptionNumber,
      patientName,
      startDate,
      endDate,
      paymentStatus,
      dispensingStatus,
      transactionStatus,
      page = 1,
      limit = 20,
    } = req.query;

    let whereConditions = [];
    let params = [];

    if (hospitalId) {
      whereConditions.push('pb.hospital_id = ?');
      params.push(hospitalId);
    }

    // Exact or partial bill number
    if (billNumber && billNumber.trim()) {
      whereConditions.push('pb.bill_number LIKE ?');
      params.push(`%${billNumber.trim()}%`);
    }

    // Prescription number
    if (prescriptionNumber && prescriptionNumber.trim()) {
      const rxClean = prescriptionNumber.trim().replace(/^RX-/i, '');
      whereConditions.push('(CAST(pb.prescription_id AS CHAR) = ? OR CAST(pb.prescription_id AS CHAR) LIKE ?)');
      params.push(rxClean, `%${rxClean}%`);
    }

    // Patient name
    if (patientName && patientName.trim()) {
      whereConditions.push('CONCAT(p.first_name, " ", p.last_name) LIKE ?');
      params.push(`%${patientName.trim()}%`);
    }

    // General search across bill number, patient name, patient UHID, prescription number, or medicine brand name
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      const rxTerm = search.trim().replace(/^RX-/i, '');
      whereConditions.push(
        '(pb.bill_number LIKE ? OR p.uhid LIKE ? OR CONCAT(p.first_name, " ", p.last_name) LIKE ? OR m.brand_name LIKE ? OR m.generic_name LIKE ? OR CAST(pb.prescription_id AS CHAR) = ?)'
      );
      params.push(term, term, term, term, term, rxTerm);
    }

    // Date range filter
    if (startDate) {
      whereConditions.push('DATE(COALESCE(pb.dispensed_at, pb.bill_date)) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      whereConditions.push('DATE(COALESCE(pb.dispensed_at, pb.bill_date)) <= ?');
      params.push(endDate);
    }

    // Payment status filter
    if (paymentStatus && paymentStatus !== 'ALL') {
      whereConditions.push('pb.payment_status = ?');
      params.push(paymentStatus);
    }

    // Dispensing status filter
    if (dispensingStatus && dispensingStatus !== 'ALL') {
      if (dispensingStatus === 'DISPENSED') {
        whereConditions.push('pb.dispensed_at IS NOT NULL');
      } else if (dispensingStatus === 'PENDING') {
        whereConditions.push('pb.dispensed_at IS NULL');
      }
    }

    // Transaction status filter
    if (transactionStatus && transactionStatus !== 'ALL') {
      if (transactionStatus === 'COMPLETED') {
        whereConditions.push('(pb.payment_status = "COMPLETED" AND pb.dispensed_at IS NOT NULL)');
      } else if (transactionStatus === 'PENDING') {
        whereConditions.push('(pb.payment_status = "PENDING" OR pb.dispensed_at IS NULL)');
      } else if (transactionStatus === 'REFUNDED') {
        whereConditions.push('(pb.payment_status = "REFUNDED" OR pr.id IS NOT NULL)');
      } else if (transactionStatus === 'CANCELLED') {
        whereConditions.push('pb.payment_status = "CANCELLED"');
      }
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const baseFromClause = `
      FROM pharmacy_bill_items pbi
      JOIN pharmacy_bills pb ON pbi.pharmacy_bill_id = pb.id
      JOIN medicines m ON pbi.medicine_id = m.id
      JOIN medicine_inventory mi ON pbi.inventory_id = mi.id
      JOIN patients p ON pb.patient_id = p.id
      LEFT JOIN prescriptions rx ON pb.prescription_id = rx.id
      LEFT JOIN doctor_profiles dp ON rx.doctor_id = dp.id
      LEFT JOIN users u_doc ON dp.user_id = u_doc.id
      LEFT JOIN users u_disp ON pb.dispensed_by = u_disp.id
      LEFT JOIN users u_bill ON pb.created_by = u_bill.id
      LEFT JOIN pharmacy_refunds pr ON (pr.pharmacy_bill_item_id = pbi.id OR (pr.pharmacy_bill_id = pb.id AND pr.medicine_id = m.id))
    `;

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total ${baseFromClause} ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [rows] = await pool.query(
      `SELECT 
        pbi.id AS transaction_item_id,
        pb.id AS bill_id,
        pb.hospital_id,
        pb.bill_number,
        pb.bill_date,
        pb.subtotal AS bill_subtotal,
        pb.discount_amount AS bill_discount_amount,
        pb.tax_amount AS bill_tax_amount,
        pb.net_amount AS bill_net_amount,
        pb.payment_status,
        pb.payment_method,
        pb.dispensed_at,
        pb.dispensed_by,
        pb.created_at AS bill_created_at,
        pbi.id AS bill_item_id,
        pbi.quantity,
        pbi.unit_price,
        pbi.total_price AS item_total_amount,
        m.id AS medicine_id,
        m.brand_name AS medicine_name,
        m.generic_name,
        m.strength,
        m.dosage_form,
        mi.batch_number,
        mi.expiry_date,
        p.id AS patient_id,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.gender AS patient_gender,
        p.phone AS patient_phone,
        rx.id AS prescription_id,
        COALESCE(CONCAT('RX-', rx.id), 'N/A') AS prescription_number,
        rx.prescription_date,
        COALESCE(CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name), 'N/A') AS doctor_name,
        dp.specialization AS doctor_specialization,
        COALESCE(CONCAT(u_disp.first_name, ' ', u_disp.last_name), 'Pending') AS dispensing_staff_name,
        CONCAT(u_bill.first_name, ' ', u_bill.last_name) AS billed_by_name,
        COALESCE(pb.dispensed_at, pb.bill_date) AS transaction_date,
        IF(pb.dispensed_at IS NOT NULL, 'DISPENSED', 'PENDING') AS dispensing_status,
        CASE 
          WHEN pb.payment_status = 'REFUNDED' OR pr.id IS NOT NULL THEN 'REFUNDED'
          WHEN pb.payment_status = 'COMPLETED' AND pb.dispensed_at IS NOT NULL THEN 'COMPLETED'
          WHEN pb.payment_status = 'CANCELLED' THEN 'CANCELLED'
          ELSE 'PENDING'
        END AS transaction_status,
        pr.id AS refund_id,
        pr.refund_amount,
        pr.refund_status,
        pr.refunded_at
       ${baseFromClause}
       ${whereClause}
       ORDER BY pb.bill_date DESC, pbi.id DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        transactions: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Transactions Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy transactions' });
  }
}

/**
 * GET /api/pharmacy/dashboard
 * Retrieve pharmacy dashboard summary metrics and statistics.
 */
export async function getPharmacyDashboard(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.role === 'SUPER_ADMIN' 
      ? (req.query.hospitalId || req.user.hospitalId) 
      : req.user.hospitalId;

    if (!hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role verification: Staff must be Pharmacist
    if (req.user.role === 'STAFF') {
      const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
      if (!isPharm) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STAFF_DESIGNATION',
          message: 'Staff member must have PHARMACIST designation to view pharmacy dashboard',
        });
      }
    }

    // 1. Total prescriptions
    const [rxCountRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM prescriptions WHERE hospital_id = ?',
      [hospitalId]
    );
    const totalPrescriptions = rxCountRows[0]?.total || 0;

    // 2. Pending dispensing (prescriptions with ACTIVE or PARTIALLY_DISPENSED status)
    const [pendingDispRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM prescriptions WHERE hospital_id = ? AND status IN ("ACTIVE", "PARTIALLY_DISPENSED")',
      [hospitalId]
    );
    const pendingDispensing = pendingDispRows[0]?.total || 0;

    // 3. Bills pending dispensing (payment completed or created, but dispensed_at is null)
    const [pendingDispBillsRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM pharmacy_bills WHERE hospital_id = ? AND dispensed_at IS NULL AND payment_status != "CANCELLED"',
      [hospitalId]
    );
    const billsPendingDispensing = pendingDispBillsRows[0]?.total || 0;

    // 4. Completed bills
    const [completedBillsRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM pharmacy_bills WHERE hospital_id = ? AND payment_status = "COMPLETED"',
      [hospitalId]
    );
    const completedBills = completedBillsRows[0]?.total || 0;

    // 5. Pending payments
    const [pendingPaymentsRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM pharmacy_bills WHERE hospital_id = ? AND payment_status = "PENDING"',
      [hospitalId]
    );
    const pendingPayments = pendingPaymentsRows[0]?.total || 0;

    // 6. Low-stock medicines (active medicines whose total non-expired stock <= reorder_level)
    const [lowStockRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM (
         SELECT m.id, m.reorder_level, COALESCE(SUM(mi.quantity_in_stock), 0) AS total_stock
         FROM medicines m
         LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id
         WHERE m.hospital_id = ? AND m.is_active = 1
         GROUP BY m.id, m.reorder_level
         HAVING total_stock <= m.reorder_level
       ) AS low_stock_sub`,
      [hospitalId]
    );
    const lowStockMedicines = lowStockRows[0]?.total || 0;

    // 7. Revenue collected
    const [revenueRows] = await pool.query(
      'SELECT COALESCE(SUM(net_amount), 0) AS total FROM pharmacy_bills WHERE hospital_id = ? AND payment_status = "COMPLETED"',
      [hospitalId]
    );
    const totalRevenue = parseFloat(revenueRows[0]?.total || 0);

    // 8. Total active medicines catalog
    const [medsCountRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM medicines WHERE hospital_id = ? AND is_active = 1',
      [hospitalId]
    );
    const totalMedicines = medsCountRows[0]?.total || 0;

    // 9. Total refunds recorded
    const [refundsCountRows] = await pool.query(
      'SELECT COUNT(*) AS total, COALESCE(SUM(refund_amount), 0) AS total_refund_amount FROM pharmacy_refunds WHERE hospital_id = ?',
      [hospitalId]
    );
    const totalRefunds = refundsCountRows[0]?.total || 0;
    const totalRefundAmount = parseFloat(refundsCountRows[0]?.total_refund_amount || 0);

    // 10. Top 5 critical low-stock items
    const [lowStockList] = await pool.query(
      `SELECT m.id, m.brand_name, m.generic_name, m.reorder_level, m.dosage_form,
              COALESCE(SUM(mi.quantity_in_stock), 0) AS total_stock
       FROM medicines m
       LEFT JOIN medicine_inventory mi ON m.id = mi.medicine_id
       WHERE m.hospital_id = ? AND m.is_active = 1
       GROUP BY m.id, m.brand_name, m.generic_name, m.reorder_level, m.dosage_form
       HAVING total_stock <= m.reorder_level
       ORDER BY total_stock ASC
       LIMIT 5`,
      [hospitalId]
    );

    // 11. Top 5 recent completed transactions
    const [recentTransactions] = await pool.query(
      `SELECT 
        pb.id AS bill_id,
        pb.bill_number,
        pb.bill_date,
        pb.net_amount,
        pb.payment_method,
        pb.payment_status,
        pb.dispensed_at,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        COALESCE(CONCAT(u_disp.first_name, ' ', u_disp.last_name), 'Pending') AS dispensed_by_name
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       LEFT JOIN users u_disp ON pb.dispensed_by = u_disp.id
       WHERE pb.hospital_id = ? AND pb.payment_status = 'COMPLETED'
       ORDER BY pb.bill_date DESC
       LIMIT 5`,
      [hospitalId]
    );

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalPrescriptions,
          pendingDispensing,
          billsPendingDispensing,
          completedBills,
          pendingPayments,
          lowStockMedicines,
          totalRevenue,
          totalMedicines,
          totalRefunds,
          totalRefundAmount,
        },
        metrics: {
          totalPrescriptions,
          pendingDispensing,
          billsPendingDispensing,
          completedBills,
          pendingPayments,
          lowStockMedicines,
          totalRevenue,
          totalMedicines,
          totalRefunds,
          totalRefundAmount,
        },
        lowStockList,
        recentTransactions,
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Dashboard Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy dashboard metrics' });
  }
}

/**
 * GET /api/pharmacy/refunds
 * Retrieve refund records for hospital.
 */
export async function getPharmacyRefunds(req, res) {
  try {
    const pool = getDbPool();
    const hospitalId = req.user.role === 'SUPER_ADMIN' 
      ? (req.query.hospitalId || req.user.hospitalId) 
      : req.user.hospitalId;

    if (!hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role verification: Staff must be Pharmacist
    if (req.user.role === 'STAFF') {
      const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
      if (!isPharm) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STAFF_DESIGNATION',
          message: 'Staff member must have PHARMACIST designation to view refunds',
        });
      }
    }

    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [countRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM pharmacy_refunds WHERE hospital_id = ?',
      [hospitalId]
    );
    const total = countRows[0]?.total || 0;

    const [rows] = await pool.query(
      `SELECT 
        pr.*,
        pb.bill_number,
        pb.net_amount AS bill_net_amount,
        p.uhid AS patient_uhid,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        m.brand_name AS medicine_name,
        m.generic_name,
        CONCAT(u.first_name, ' ', u.last_name) AS refunded_by_name
       FROM pharmacy_refunds pr
       JOIN pharmacy_bills pb ON pr.pharmacy_bill_id = pb.id
       JOIN patients p ON pr.patient_id = p.id
       JOIN medicines m ON pr.medicine_id = m.id
       LEFT JOIN users u ON pr.refunded_by = u.id
       WHERE pr.hospital_id = ?
       ORDER BY pr.refunded_at DESC
       LIMIT ? OFFSET ?`,
      [hospitalId, parseInt(limit, 10), offset]
    );

    return res.status(200).json({
      success: true,
      data: {
        refunds: rows,
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
        },
      },
    });
  } catch (error) {
    console.error('[Get Pharmacy Refunds Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve pharmacy refunds' });
  }
}

/**
 * POST /api/pharmacy/refunds
 * Record a refund for a pharmacy bill item (Hospital Admin Only).
 */
export async function createPharmacyRefund(req, res) {
  let conn = null;
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: 'Hospital context required' });
    }

    // Role check: Only Super Admin and Hospital Admin can manage refunds
    if (req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'HOSPITAL_ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_REFUND_MANAGE',
        message: 'Only authorized Hospital Admin can process pharmacy refunds',
      });
    }

    const {
      billId,
      billItemId,
      medicineId,
      quantity,
      refundAmount,
      reason,
      status = 'PROCESSED',
    } = req.body;

    if (!billId || !medicineId || !quantity || refundAmount === undefined) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'billId, medicineId, quantity, and refundAmount are required',
      });
    }

    const pool = getDbPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Verify bill exists in hospital
    const [billRows] = await conn.query(
      'SELECT * FROM pharmacy_bills WHERE id = ? FOR UPDATE',
      [billId]
    );

    if (billRows.length === 0 || billRows[0].hospital_id !== hospitalId) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found in your hospital' });
    }

    const bill = billRows[0];

    // Insert refund record
    const [insRes] = await conn.query(
      `INSERT INTO pharmacy_refunds 
       (hospital_id, pharmacy_bill_id, pharmacy_bill_item_id, patient_id, medicine_id, quantity, refund_amount, reason, refund_status, refunded_by, refunded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        hospitalId,
        billId,
        billItemId || null,
        bill.patient_id,
        medicineId,
        parseInt(quantity, 10),
        parseFloat(refundAmount),
        reason || 'Patient refund request',
        status,
        req.user.id,
      ]
    );

    // If total refunded covers the bill, update bill payment_status to REFUNDED
    const [refundTotalRows] = await conn.query(
      'SELECT SUM(refund_amount) AS total_refunded FROM pharmacy_refunds WHERE pharmacy_bill_id = ?',
      [billId]
    );
    const totalRefunded = parseFloat(refundTotalRows[0]?.total_refunded || 0);

    if (totalRefunded >= parseFloat(bill.net_amount)) {
      await conn.query(
        'UPDATE pharmacy_bills SET payment_status = "REFUNDED" WHERE id = ?',
        [billId]
      );
    }

    await conn.commit();

    await logActivity(pool, {
      hospitalId,
      userId: req.user.id,
      action: 'RECORD_PHARMACY_REFUND',
      entityType: 'PHARMACY_REFUND',
      entityId: insRes.insertId,
      details: { billId, billNumber: bill.bill_number, refundAmount, quantity, reason },
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const [createdRows] = await pool.query(
      `SELECT pr.*, m.brand_name AS medicine_name, pb.bill_number
       FROM pharmacy_refunds pr
       JOIN medicines m ON pr.medicine_id = m.id
       JOIN pharmacy_bills pb ON pr.pharmacy_bill_id = pb.id
       WHERE pr.id = ?`,
      [insRes.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Pharmacy refund recorded successfully',
      data: createdRows[0],
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('[Create Pharmacy Refund Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to record pharmacy refund' });
  } finally {
    if (conn) conn.release();
  }
}

/**
 * GET /api/pharmacy/patient/my-medicines
 * Retrieve complete medicine lifecycle history for the logged-in patient.
 */
export async function getPatientMedicinesLifecycle(req, res) {
  try {
    const pool = getDbPool();
    const [pRows] = await pool.query('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }
    const patientId = pRows[0].id;

    // 1. Prescribed medicines
    const [prescribedRows] = await pool.query(
      `SELECT 
        pi.id AS item_id,
        rx.id AS prescription_id,
        rx.prescription_date,
        rx.status AS prescription_status,
        rx.diagnosis,
        CONCAT('Dr. ', u_doc.first_name, ' ', u_doc.last_name) AS doctor_name,
        dp.specialization AS doctor_specialization,
        m.id AS medicine_id,
        m.brand_name AS medicine_name,
        m.generic_name,
        m.dosage_form,
        m.strength,
        pi.dosage,
        pi.frequency,
        pi.duration_days,
        pi.total_quantity,
        pi.instructions
       FROM prescriptions rx
       JOIN prescription_items pi ON rx.id = pi.prescription_id
       JOIN medicines m ON pi.medicine_id = m.id
       JOIN doctor_profiles dp ON rx.doctor_id = dp.id
       JOIN users u_doc ON dp.user_id = u_doc.id
       WHERE rx.patient_id = ?
       ORDER BY rx.prescription_date DESC`,
      [patientId]
    );

    // 2. Purchased & Dispensed medicines
    const [purchasedRows] = await pool.query(
      `SELECT 
        pbi.id AS transaction_item_id,
        pb.id AS bill_id,
        pb.bill_number,
        pb.bill_date,
        pb.payment_status,
        pb.payment_method,
        pb.dispensed_at,
        CONCAT(u_disp.first_name, ' ', u_disp.last_name) AS dispensed_by_name,
        m.id AS medicine_id,
        m.brand_name AS medicine_name,
        m.generic_name,
        m.dosage_form,
        m.strength,
        pbi.quantity,
        pbi.unit_price,
        pbi.total_price
       FROM pharmacy_bills pb
       JOIN pharmacy_bill_items pbi ON pb.id = pbi.pharmacy_bill_id
       JOIN medicines m ON pbi.medicine_id = m.id
       LEFT JOIN users u_disp ON pb.dispensed_by = u_disp.id
       WHERE pb.patient_id = ? AND pb.payment_status IN ('COMPLETED', 'REFUNDED')
       ORDER BY pb.bill_date DESC`,
      [patientId]
    );

    // Filter dispensed
    const dispensedRows = purchasedRows.filter(p => p.dispensed_at !== null);

    // 3. Refunded medicines
    const [refundedRows] = await pool.query(
      `SELECT 
        pr.id,
        pr.pharmacy_bill_id,
        pb.bill_number,
        pr.medicine_id,
        m.brand_name AS medicine_name,
        pr.quantity,
        pr.refund_amount,
        pr.reason,
        pr.refund_status,
        pr.refunded_at
       FROM pharmacy_refunds pr
       JOIN pharmacy_bills pb ON pr.pharmacy_bill_id = pb.id
       JOIN medicines m ON pr.medicine_id = m.id
       WHERE pr.patient_id = ?
       ORDER BY pr.refunded_at DESC`,
      [patientId]
    );

    return res.status(200).json({
      success: true,
      data: {
        prescribed: prescribedRows,
        purchased: purchasedRows,
        dispensed: dispensedRows,
        refunded: refundedRows,
        counts: {
          totalPrescribed: prescribedRows.length,
          totalPurchased: purchasedRows.length,
          totalDispensed: dispensedRows.length,
          totalRefunded: refundedRows.length,
        },
      },
    });
  } catch (error) {
    console.error('[Get Patient Medicines Lifecycle Error]:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve medicine lifecycle history' });
  }
}
