import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { getDbPool } from '../database/connection.js';
import {
  getMasterCategories,
  createMasterCategory,
  getMasterCategoryById,
  updateMasterCategory,
  toggleMasterCategoryStatus,
  getAvailableCategories,
  getHospitalMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  toggleMedicineStatus,
  addMedicineBatch,
  getPharmacyPrescriptions,
  getPharmacyPrescriptionById,
  getPharmacyBills,
  getPharmacyBillById,
  createPharmacyBill,
  recordBillPayment,
  dispenseBill,
  getStockTransactions,
  getPharmacyTransactions,
  getPharmacyDashboard,
  getPharmacyRefunds,
  createPharmacyRefund,
  getPatientPrescriptions,
  getPatientPharmacyBills,
  getPatientPharmacyBillById,
  getPatientMedicinesLifecycle,
  isAuthorizedPharmacyStaff,
} from '../controllers/pharmacy.controller.js';

const router = Router();

/**
 * Middleware ensuring only Hospital Admin or Staff with PHARMACIST designation can access pharmacy operations.
 * Non-pharmacist staff members (Receptionists, Nurses, Lab Techs) are rejected with 403 Forbidden.
 */
export async function requirePharmacistOrAdmin(req, res, next) {
  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'HOSPITAL_ADMIN') {
    return next();
  }
  if (req.user.role === 'STAFF') {
    const pool = getDbPool();
    const isPharm = await isAuthorizedPharmacyStaff(pool, req.user);
    if (isPharm) {
      return next();
    }
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_STAFF_DESIGNATION',
      message: 'Staff member must have PHARMACIST designation to access pharmacy management',
    });
  }
  return res.status(403).json({
    success: false,
    code: 'ACCESS_DENIED',
    message: 'Access denied: Hospital Admin or Pharmacist designation required',
  });
}

// ============================================================================
// 1. MASTER MEDICINE CATEGORIES (SUPER ADMIN)
// ============================================================================
router.get('/master-categories', authenticate, getMasterCategories);
router.post('/master-categories', authenticate, requireRole('SUPER_ADMIN'), createMasterCategory);
router.get('/master-categories/:id', authenticate, getMasterCategoryById);
router.put('/master-categories/:id', authenticate, requireRole('SUPER_ADMIN'), updateMasterCategory);
router.patch('/master-categories/:id/status', authenticate, requireRole('SUPER_ADMIN'), toggleMasterCategoryStatus);
router.get('/categories', authenticate, getAvailableCategories);

// ============================================================================
// 2. HOSPITAL MEDICINES & INVENTORY (HOSPITAL ADMIN / PHARMACIST)
// ============================================================================
router.get('/medicines', authenticate, requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR'), getHospitalMedicines);
router.post('/medicines', authenticate, requirePharmacistOrAdmin, createMedicine);
router.get('/medicines/:id', authenticate, requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR'), getMedicineById);
router.put('/medicines/:id', authenticate, requirePharmacistOrAdmin, updateMedicine);
router.patch('/medicines/:id/status', authenticate, requirePharmacistOrAdmin, toggleMedicineStatus);
router.post('/medicines/:id/batches', authenticate, requirePharmacistOrAdmin, addMedicineBatch);

// ============================================================================
// 3. PRESCRIPTION QUEUE (HOSPITAL ADMIN / PHARMACIST)
// ============================================================================
router.get('/prescriptions', authenticate, requirePharmacistOrAdmin, getPharmacyPrescriptions);
router.get(
  '/prescriptions/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR', 'PATIENT'),
  getPharmacyPrescriptionById
);

// ============================================================================
// 4. PHARMACY BILLING & PAYMENTS (HOSPITAL ADMIN / PHARMACIST)
// ============================================================================
router.get('/bills', authenticate, requirePharmacistOrAdmin, getPharmacyBills);
router.post('/bills', authenticate, requirePharmacistOrAdmin, createPharmacyBill);
router.get(
  '/bills/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR', 'PATIENT'),
  getPharmacyBillById
);
router.post('/bills/:id/payments', authenticate, requirePharmacistOrAdmin, recordBillPayment);
router.post('/bills/:id/dispense', authenticate, requirePharmacistOrAdmin, dispenseBill);

// ============================================================================
// 5. STOCK AUDIT TRANSACTIONS
// ============================================================================
router.get('/stock-transactions', authenticate, requirePharmacistOrAdmin, getStockTransactions);

// ============================================================================
// 6. PHARMACY TRANSACTION HISTORY & DASHBOARD (TASK 19)
// ============================================================================
router.get('/transactions', authenticate, requirePharmacistOrAdmin, getPharmacyTransactions);
router.get('/dashboard', authenticate, requirePharmacistOrAdmin, getPharmacyDashboard);
router.get('/refunds', authenticate, requirePharmacistOrAdmin, getPharmacyRefunds);
router.post('/refunds', authenticate, requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'), createPharmacyRefund);

// ============================================================================
// 7. PATIENT PORTAL
// ============================================================================
router.get('/patient/my-prescriptions', authenticate, requireRole('PATIENT'), getPatientPrescriptions);
router.get('/patient/my-bills', authenticate, requireRole('PATIENT'), getPatientPharmacyBills);
router.get('/patient/bills/:id', authenticate, requireRole('PATIENT'), getPatientPharmacyBillById);
router.get('/patient/my-medicines', authenticate, requireRole('PATIENT'), getPatientMedicinesLifecycle);

export default router;
