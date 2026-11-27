import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getAdmittedPatients,
  getAdmissionRounds,
  getRoundById,
  getPrescribableMedicines,
  createRound,
  updateRound,
} from '../controllers/ipdRound.controller.js';

const router = Router();

// ============================================================================
// IPD DAILY CONSULTATION / ROUNDS ROUTES
// ============================================================================

// List admitted patients for rounds workflow
router.get(
  '/admissions',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN', 'STAFF'),
  getAdmittedPatients
);

// Get prescribable medicines catalog for inpatient rounds
router.get(
  '/prescribable-medicines',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN'),
  getPrescribableMedicines
);

// Get daily consultation rounds history for an inpatient admission
router.get(
  '/admission/:admissionId',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN', 'STAFF'),
  getAdmissionRounds
);

// Get single daily round details
router.get(
  '/:id',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN', 'STAFF'),
  getRoundById
);

// Record a new daily consultation round (Doctor / Hospital Admin)
router.post(
  '/',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN'),
  createRound
);

// Update a daily consultation round
router.put(
  '/:id',
  authenticate,
  requireRole('DOCTOR', 'HOSPITAL_ADMIN'),
  updateRound
);

export default router;
