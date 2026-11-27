import { Router } from 'express';
import {
  login,
  logout,
  me,
  changePassword,
  provisionHospitalAdmin,
  provisionDoctor,
  provisionStaff,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole, requireHospitalTenant } from '../middleware/role.middleware.js';

const router = Router();

// Public Authentication Endpoints
router.post('/login', login);
router.post('/logout', logout);

// Authenticated User Endpoints
router.get('/me', authenticate, me);
router.post('/change-password', authenticate, changePassword);

// Hierarchical Account Creation Endpoints (Task 04 Foundation)
// 1. Super Admin provisions Hospital Admin
router.post(
  '/provision/hospital-admin',
  authenticate,
  requireRole('SUPER_ADMIN'),
  provisionHospitalAdmin
);

// 2. Hospital Admin provisions Doctor
router.post(
  '/provision/doctor',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  requireHospitalTenant,
  provisionDoctor
);

// 3. Hospital Admin provisions Staff
router.post(
  '/provision/staff',
  authenticate,
  requireRole('HOSPITAL_ADMIN'),
  requireHospitalTenant,
  provisionStaff
);

export default router;

