import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getConsultationBills,
  getPatientConsultationBills,
  getConsultationBillById,
  getConsultationBillByAppointmentId,
  confirmCashPayment,
  getBillingMetrics,
} from '../controllers/billing.controller.js';

const router = express.Router();

// Summary metrics (Hospital Admin, Staff)
router.get('/metrics', authenticate, requireRole('HOSPITAL_ADMIN', 'STAFF', 'SUPER_ADMIN'), getBillingMetrics);

// Patient Portal dedicated bills list (Patients only see completed bills)
router.get('/my-bills', authenticate, requireRole('PATIENT'), getPatientConsultationBills);

// List consultation bills with filters & tenant isolation
router.get(
  '/',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR', 'PATIENT', 'SUPER_ADMIN'),
  getConsultationBills
);

// Get bill by appointment ID
router.get(
  '/appointment/:appointmentId',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR', 'PATIENT', 'SUPER_ADMIN'),
  getConsultationBillByAppointmentId
);

// Get single consultation bill details by bill ID
router.get(
  '/:id',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'DOCTOR', 'PATIENT', 'SUPER_ADMIN'),
  getConsultationBillById
);

// Confirm cash payment (Receptionist / Hospital Admin only; Doctors and Patients forbidden)
router.patch(
  '/:id/confirm-payment',
  authenticate,
  requireRole('HOSPITAL_ADMIN', 'STAFF', 'SUPER_ADMIN'),
  confirmCashPayment
);

export default router;
