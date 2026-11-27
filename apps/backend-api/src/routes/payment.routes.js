import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  createConsultationOrder,
  createPharmacyOrder,
  verifyPayment,
  cancelPayment,
  handleWebhook,
  getTransactionStatus,
} from '../controllers/payment.controller.js';

const router = express.Router();

// 1. Create Razorpay order for consultation fee billing
router.post('/create-consultation-order', authenticate, createConsultationOrder);

// 2. Create Razorpay order for pharmacy billing
router.post('/create-pharmacy-order', authenticate, createPharmacyOrder);

// 3. Verify Razorpay payment signature & capture transaction
router.post('/verify', authenticate, verifyPayment);

// 4. Cancel payment session
router.post('/cancel', authenticate, cancelPayment);

// 5. Query order status
router.get('/order/:orderId', authenticate, getTransactionStatus);
router.get('/status/:orderId', authenticate, getTransactionStatus);

// 6. Asynchronous server-to-server webhook callback (authenticated cryptographically via HMAC)
router.post('/webhook', handleWebhook);

export default router;
