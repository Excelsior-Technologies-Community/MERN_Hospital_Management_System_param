import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getAppointmentMeta,
  getDoctorSlots,
  getAppointments,
  getAppointmentById,
  bookAppointment,
  rescheduleAppointment,
  cancelAppointment,
  confirmAppointment,
  rejectAppointment,
  updateAppointmentStatus,
  updateAppointmentPayment,
  processDoctorTimeouts,
  sendAppointmentReminders,
} from '../controllers/appointment.controller.js';

const router = express.Router();

// Form options & metadata
router.get('/meta', authenticate, getAppointmentMeta);

// Available slots for doctor on date
router.get('/slots', authenticate, getDoctorSlots);

// Process acceptance timeouts
router.post('/process-timeouts', authenticate, requireRole('HOSPITAL_ADMIN', 'STAFF', 'SUPER_ADMIN'), processDoctorTimeouts);

// Send 24h reminders
router.post('/send-reminders', authenticate, requireRole('HOSPITAL_ADMIN', 'STAFF', 'SUPER_ADMIN'), sendAppointmentReminders);

// Appointment listing
router.get(
  '/',
  authenticate,
  requireRole('PATIENT', 'DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  getAppointments
);

// Appointment details
router.get(
  '/:id',
  authenticate,
  requireRole('PATIENT', 'DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  getAppointmentById
);

// Book appointment
router.post(
  '/',
  authenticate,
  requireRole('PATIENT', 'STAFF', 'HOSPITAL_ADMIN'),
  bookAppointment
);

// Reschedule appointment
router.post(
  '/:id/reschedule',
  authenticate,
  requireRole('PATIENT', 'STAFF', 'HOSPITAL_ADMIN'),
  rescheduleAppointment
);

// Cancel appointment
router.post(
  '/:id/cancel',
  authenticate,
  requireRole('PATIENT', 'DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  cancelAppointment
);

// Doctor / Staff Confirm
router.post(
  '/:id/confirm',
  authenticate,
  requireRole('DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  confirmAppointment
);

// Doctor / Staff Reject
router.post(
  '/:id/reject',
  authenticate,
  requireRole('DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  rejectAppointment
);

// Clinical status state machine updates
router.patch(
  '/:id/status',
  authenticate,
  requireRole('DOCTOR', 'STAFF', 'HOSPITAL_ADMIN'),
  updateAppointmentStatus
);

// Consultation fee payment status update
router.patch(
  '/:id/payment',
  authenticate,
  requireRole('STAFF', 'HOSPITAL_ADMIN'),
  updateAppointmentPayment
);

export default router;

