import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getWards,
  getWardById,
  createWard,
  updateWard,
  deleteWard,
} from '../controllers/ward.controller.js';

const router = Router();

// ============================================================================
// WARD MANAGEMENT ROUTES
// ============================================================================

// List hospital wards with occupancy statistics
router.get(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getWards
);

// Get single ward with beds list
router.get(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'),
  getWardById
);

// Create new ward (Hospital Admin only)
router.post(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  createWard
);

// Update ward details (Hospital Admin only)
router.put(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  updateWard
);

// Delete ward (Hospital Admin only)
router.delete(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  deleteWard
);

export default router;
