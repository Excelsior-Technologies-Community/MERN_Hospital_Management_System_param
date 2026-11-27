import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getEmailNotifications,
  getEmailNotificationById,
  retryEmailNotification,
  getSmtpStatus,
} from '../controllers/notification.controller.js';

const router = express.Router();

// Outbound Email Tracking Logs
router.get(
  '/emails',
  authenticate,
  requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'),
  getEmailNotifications
);

// Single Email Tracking Detail
router.get(
  '/emails/:id',
  authenticate,
  requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'),
  getEmailNotificationById
);

// Manually retry a failed email notification
router.post(
  '/emails/:id/retry',
  authenticate,
  requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'),
  retryEmailNotification
);

// SMTP configuration & connection health check
router.get(
  '/smtp-status',
  authenticate,
  requireRole('SUPER_ADMIN', 'HOSPITAL_ADMIN'),
  getSmtpStatus
);

export default router;
