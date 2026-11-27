import { Router } from 'express';
import {
  getPatientMeta,
  registerPatientSelf,
  getPatients,
  getPatientById,
  getPatientMe,
  createPatient,
  updatePatient,
  updatePatientMe,
  addPatientAllergy,
} from '../controllers/patient.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole, requireHospitalTenant } from '../middleware/role.middleware.js';

const router = Router();

// Public Metadata & Patient Self-Registration
router.get('/meta', getPatientMeta);
router.post('/register', registerPatientSelf);

// Authenticated Patient's Own Profile Endpoints
router.get('/me', authenticate, requireRole('PATIENT'), getPatientMe);
router.put('/me', authenticate, requireRole('PATIENT'), updatePatientMe);

// Hospital-Scoped Patient Listing & Creation (Hospital Admin & Staff)
router.get(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR'),
  requireHospitalTenant,
  getPatients
);

router.post(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF'),
  requireHospitalTenant,
  createPatient
);

// Patient Details & Update (Hospital Admin, Staff, or the Patient themself)
router.get('/:id', authenticate, getPatientById);
router.put('/:id', authenticate, updatePatient);
router.post('/:id/allergies', authenticate, addPatientAllergy);

export default router;

