import { Router } from 'express';
import {
  getGlobalDepartments,
  getHospitalDepartments,
  getHospitalDepartmentById,
  assignHospitalDepartment,
  updateHospitalDepartment,
  updateHospitalDepartmentStatus,
} from '../controllers/department.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole, requireHospitalTenant } from '../middleware/role.middleware.js';

const router = Router();

// Protect all department routes: must be authenticated as HOSPITAL_ADMIN and scoped to tenant
router.use(authenticate, requireRole('HOSPITAL_ADMIN'), requireHospitalTenant);

// Global Department Master retrieval (read-only for Hospital Admin)
router.get('/global', getGlobalDepartments);

// Hospital-specific department endpoints
router.get('/', getHospitalDepartments);
router.post('/', assignHospitalDepartment);
router.get('/:id', getHospitalDepartmentById);
router.put('/:id', updateHospitalDepartment);
router.patch('/:id/status', updateHospitalDepartmentStatus);

export default router;

