import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getBeds,
  getBedById,
  createBed,
  updateBed,
  deleteBed,
  allocateBed,
  transferBed,
  getBedMetrics,
} from '../controllers/bed.controller.js';

const router = Router();

// ============================================================================
// BED MANAGEMENT ROUTES
// ============================================================================

// Bed & ward metrics overview
router.get(
  '/overview/metrics',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getBedMetrics
);

// Allocate bed to an admitted patient
router.post(
  '/allocate',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  allocateBed
);

// Transfer admitted patient to another bed
router.post(
  '/transfer',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  transferBed
);

// List hospital beds with occupants
router.get(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getBeds
);

// Get single bed with assignment history
router.get(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getBedById
);

// Create bed (Hospital Admin only)
router.post(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  createBed
);

// Update bed (Hospital Admin only)
router.put(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  updateBed
);

// Delete bed (Hospital Admin only)
router.delete(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  deleteBed
);

export default router;
