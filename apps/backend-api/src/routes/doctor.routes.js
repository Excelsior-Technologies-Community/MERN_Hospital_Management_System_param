import { Router } from 'express';
import {
  getDoctorFormOptions,
  getDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  updateDoctorStatus,
} from '../controllers/doctor.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole, requireHospitalTenant } from '../middleware/role.middleware.js';

const router = Router();

// Protect all doctor routes: only HOSPITAL_ADMIN role and hospital tenant scope
router.use(authenticate, requireRole('HOSPITAL_ADMIN'), requireHospitalTenant);

// Meta / form dropdown options (active departments + clinical designations)
router.get('/meta', getDoctorFormOptions);

// Doctor management endpoints
router.get('/', getDoctors);
router.post('/', createDoctor);
router.get('/:id', getDoctorById);
router.put('/:id', updateDoctor);
router.patch('/:id/status', updateDoctorStatus);

export default router;

