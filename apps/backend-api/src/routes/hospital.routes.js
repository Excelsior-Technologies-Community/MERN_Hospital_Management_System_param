import { Router } from 'express';
import {
  getHospitals,
  getHospitalById,
  createHospital,
  updateHospital,
  updateHospitalStatus,
  getHospitalAdmins,
  assignHospitalAdmin,
} from '../controllers/hospital.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// Enforce authentication and SUPER_ADMIN role for all hospital management routes
router.use(authenticate, requireRole('SUPER_ADMIN'));

// Hospital CRUD and listing
router.get('/', getHospitals);
router.post('/', createHospital);
router.get('/:id', getHospitalById);
router.put('/:id', updateHospital);
router.patch('/:id/status', updateHospitalStatus);

// Hospital Admin assignment routes
router.get('/:id/admins', getHospitalAdmins);
router.post('/:id/admins', assignHospitalAdmin);

export default router;
