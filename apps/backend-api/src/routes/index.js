import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import hospitalRoutes from './hospital.routes.js';
import masterRoutes from './master.routes.js';
import departmentRoutes from './department.routes.js';
import doctorRoutes from './doctor.routes.js';
import staffRoutes from './staff.routes.js';
import patientRoutes from './patient.routes.js';
import appointmentRoutes from './appointment.routes.js';
import consultationRoutes from './consultation.routes.js';
import laboratoryRoutes from './laboratory.routes.js';
import pharmacyRoutes from './pharmacy.routes.js';
import admissionRoutes from './admission.routes.js';
import wardRoutes from './ward.routes.js';
import bedRoutes from './bed.routes.js';
import ipdRoundRoutes from './ipdRound.routes.js';
import notificationRoutes from './notification.routes.js';
import billingRoutes from './billing.routes.js';
import paymentRoutes from './payment.routes.js';

const router = Router();

// Mount health routes under /api
router.use('/', healthRoutes);

// Mount authentication routes under /api/auth
router.use('/auth', authRoutes);

// Mount hospital management routes under /api/hospitals
router.use('/hospitals', hospitalRoutes);

// Mount master data routes under /api/masters
router.use('/masters', masterRoutes);

// Mount hospital department management routes under /api/departments
router.use('/departments', departmentRoutes);

// Mount hospital doctor management routes under /api/doctors
router.use('/doctors', doctorRoutes);

// Mount hospital staff management routes under /api/staff
router.use('/staff', staffRoutes);

// Mount patient management routes under /api/patients
router.use('/patients', patientRoutes);

// Mount appointment management routes under /api/appointments
router.use('/appointments', appointmentRoutes);

// Mount consultation and e-prescription routes under /api/consultations
router.use('/consultations', consultationRoutes);

// Mount laboratory and investigation routes under /api/laboratory
router.use('/laboratory', laboratoryRoutes);

// Mount pharmacy management routes under /api/pharmacy
router.use('/pharmacy', pharmacyRoutes);

// Mount IPD admission management routes under /api/admissions
router.use('/admissions', admissionRoutes);

// Mount Ward management routes under /api/wards
router.use('/wards', wardRoutes);

// Mount Bed management routes under /api/beds
router.use('/beds', bedRoutes);

// Mount IPD Daily Consultation / Rounds routes under /api/ipd-rounds
router.use('/ipd-rounds', ipdRoundRoutes);

// Mount Email and Notifications routes under /api/notifications
router.use('/notifications', notificationRoutes);

// Mount Consultation Billing routes under /api/consultation-bills and /api/billing
router.use('/consultation-bills', billingRoutes);
router.use('/billing', billingRoutes);

// Mount Razorpay online payments routes under /api/payments
router.use('/payments', paymentRoutes);

export default router;


