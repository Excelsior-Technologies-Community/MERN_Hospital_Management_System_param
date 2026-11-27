import { Router } from 'express';
import {
  getStaffFormOptions,
  getStaff,
  getStaffById,
  createStaff,
  updateStaff,
  updateStaffStatus,
} from '../controllers/staff.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole, requireHospitalTenant } from '../middleware/role.middleware.js';

const router = Router();

// Protect all staff routes: only HOSPITAL_ADMIN role and hospital tenant scope
router.use(authenticate, requireRole('HOSPITAL_ADMIN'), requireHospitalTenant);

// Meta / form dropdown options (active departments + designations + staff types)
router.get('/meta', getStaffFormOptions);

// Staff management endpoints
router.get('/', getStaff);
router.post('/', createStaff);
router.get('/:id', getStaffById);
router.put('/:id', updateStaff);
router.patch('/:id/status', updateStaffStatus);

export default router;

