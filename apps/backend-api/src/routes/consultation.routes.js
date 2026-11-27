import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getPrescribableMedicines,
  getAppointmentConsultation,
  createOrSubmitConsultation,
  getConsultationById,
  updateConsultation,
  getPatientConsultationHistory,
  getMyConsultationHistory,
} from '../controllers/consultation.controller.js';

const router = express.Router();

// Search & list prescribable medicines (Doctor Consultation Workflow)
router.get(
  '/medicines',
  authenticate,
  requireRole('DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  getPrescribableMedicines
);

// Patient's own consultation history
router.get(
  '/my-history',
  authenticate,
  requireRole('PATIENT'),
  getMyConsultationHistory
);

// Retrieve consultation for a specific appointment
router.get(
  '/appointment/:appointmentId',
  authenticate,
  requireRole('DOCTOR', 'PATIENT', 'STAFF', 'HOSPITAL_ADMIN'),
  getAppointmentConsultation
);

// Retrieve patient consultation history
router.get(
  '/patient/:patientId',
  authenticate,
  requireRole('DOCTOR', 'PATIENT', 'STAFF', 'HOSPITAL_ADMIN'),
  getPatientConsultationHistory
);

// View consultation details by ID
router.get(
  '/:id',
  authenticate,
  requireRole('DOCTOR', 'PATIENT', 'STAFF', 'HOSPITAL_ADMIN'),
  getConsultationById
);

// Create and submit Daily Consultation & E-Prescription (Doctor Only)
router.post(
  '/',
  authenticate,
  requireRole('DOCTOR'),
  createOrSubmitConsultation
);

// Update consultation details where permitted (Doctor Only)
router.put(
  '/:id',
  authenticate,
  requireRole('DOCTOR'),
  updateConsultation
);

export default router;

