import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  createAdmission,
  getAdmissions,
  getAdmissionById,
  updateAdmission,
  dischargePatient,
  getAdmissionOptions,
  getPatientAdmissionHistory,
  getMyAdmissions,
} from '../controllers/admission.controller.js';

const router = Router();

// ============================================================================
// IPD ADMISSIONS ROUTES
// ============================================================================

// Metadata & dropdown options
router.get(
  '/meta/options',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getAdmissionOptions
);

// Patient portal - My admissions
router.get(
  '/patient/my-admissions',
  authenticate,
  requireRole('PATIENT'),
  getMyAdmissions
);

// Patient admission history (Hospital Staff / Doctor / Admin view)
router.get(
  '/patient/:patientId/history',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getPatientAdmissionHistory
);

// List admissions
router.get(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getAdmissions
);

// Create new IPD admission
router.post(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  createAdmission
);

// Single admission details
router.get(
  '/:id',
  authenticate,
  getAdmissionById
);

// Update admission details / bed transfer
router.put(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  updateAdmission
);

// Discharge admitted patient
router.post(
  '/:id/discharge',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR'),
  dischargePatient
);

export default router;
