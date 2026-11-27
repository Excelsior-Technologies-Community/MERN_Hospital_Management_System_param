import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getMasterLabTests,
  createMasterLabTest,
  getMasterLabTestById,
  updateMasterLabTest,
  toggleMasterLabTestStatus,
  getHospitalLabTests,
  getAvailableMasterTests,
  assignHospitalLabTest,
  updateHospitalLabTest,
  toggleHospitalLabTestStatus,
  getOrderableTests,
  orderInvestigationTests,
  getAppointmentInvestigations,
  getLabOrders,
  getLabOrderById,
  updateLabOrderStatus,
  updateLabOrderPayment,
  uploadLabReport,
  getLabReportById,
  downloadLabReport,
  getMyLabTests,
} from '../controllers/laboratory.controller.js';

const router = Router();

// Multer memory storage configuration for file uploads (up to 10MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const uploadReportMiddleware = (req, res, next) => {
  upload.any()(req, res, (err) => {
    if (err) return next(err);
    if (req.files && req.files.length > 0) {
      req.file = req.files[0];
    }
    next();
  });
};

// Optional auth wrapper for download route that checks query parameter token if no auth header
function optionalAuthOrQueryToken(req, res, next) {
  if (req.headers.authorization) {
    return authenticate(req, res, next);
  }
  if (req.query.token) {
    return next();
  }
  return authenticate(req, res, next);
}

// ============================================================================
// 1. MASTER LABORATORY TESTS (SUPER ADMIN)
// ============================================================================
router.get('/master-tests', authenticate, requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'), getMasterLabTests);
router.post('/master-tests', authenticate, requireRole('SUPER_ADMIN'), createMasterLabTest);
router.get('/master-tests/:id', authenticate, requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'), getMasterLabTestById);
router.put('/master-tests/:id', authenticate, requireRole('SUPER_ADMIN'), updateMasterLabTest);
router.patch('/master-tests/:id/status', authenticate, requireRole('SUPER_ADMIN'), toggleMasterLabTestStatus);

// ============================================================================
// 2. HOSPITAL LABORATORY TESTS (HOSPITAL ADMIN)
// ============================================================================
router.get('/hospital-tests', authenticate, requireRole('HOSPITAL_ADMIN', 'DOCTOR', 'STAFF'), getHospitalLabTests);
router.get('/available-master-tests', authenticate, requireRole('HOSPITAL_ADMIN'), getAvailableMasterTests);
router.post('/hospital-tests', authenticate, requireRole('HOSPITAL_ADMIN'), assignHospitalLabTest);
router.put('/hospital-tests/:id', authenticate, requireRole('HOSPITAL_ADMIN'), updateHospitalLabTest);
router.patch('/hospital-tests/:id/status', authenticate, requireRole('HOSPITAL_ADMIN'), toggleHospitalLabTestStatus);

// ============================================================================
// 3. INVESTIGATION REQUESTS (DOCTOR CONSULTATION)
// ============================================================================
router.get('/orderable-tests', authenticate, requireRole('DOCTOR', 'HOSPITAL_ADMIN'), getOrderableTests);
router.post('/investigations', authenticate, requireRole('DOCTOR', 'HOSPITAL_ADMIN'), orderInvestigationTests);
router.get(
  '/investigations/appointment/:appointmentId',
  authenticate,
  requireRole('DOCTOR', 'STAFF', 'HOSPITAL_ADMIN', 'PATIENT'),
  getAppointmentInvestigations
);

// ============================================================================
// 4. LABORATORY WORKSPACE & ORDERS (STAFF / HOSPITAL ADMIN / DOCTOR)
// ============================================================================
router.get('/orders', authenticate, requireRole('STAFF', 'HOSPITAL_ADMIN', 'DOCTOR'), getLabOrders);
router.get('/orders/:id', authenticate, requireRole('STAFF', 'HOSPITAL_ADMIN', 'DOCTOR', 'PATIENT'), getLabOrderById);
router.patch('/orders/:id/status', authenticate, requireRole('STAFF', 'HOSPITAL_ADMIN'), updateLabOrderStatus);
router.patch('/orders/:id/payment', authenticate, requireRole('STAFF', 'HOSPITAL_ADMIN'), updateLabOrderPayment);

// ============================================================================
// 5. REPORT UPLOAD, VIEW, AND DOWNLOAD
// ============================================================================
router.post(
  '/reports',
  authenticate,
  requireRole('STAFF', 'HOSPITAL_ADMIN'),
  uploadReportMiddleware,
  uploadLabReport
);
router.get(
  '/reports/:reportId',
  authenticate,
  requireRole('STAFF', 'HOSPITAL_ADMIN', 'DOCTOR', 'PATIENT'),
  getLabReportById
);
router.get('/reports/:reportId/download', optionalAuthOrQueryToken, downloadLabReport);
router.get('/reports/:reportId/view', optionalAuthOrQueryToken, downloadLabReport);

// ============================================================================
// 6. PATIENT PORTAL
// ============================================================================
router.get('/patient/my-tests', authenticate, requireRole('PATIENT'), getMyLabTests);

export default router;
