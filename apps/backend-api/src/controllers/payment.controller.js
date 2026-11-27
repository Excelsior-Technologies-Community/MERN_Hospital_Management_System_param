import { getDbPool } from '../database/connection.js';
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  recordSuccessfulPayment,
  recordFailedPayment,
  recordCancelledPayment,
} from '../services/razorpay.service.js';

/**
 * Resolves patient profile ID from authenticated user token.
 */
async function resolvePatientId(pool, user) {
  if (user.role === 'PATIENT') {
    const [rows] = await pool.query('SELECT id, hospital_id FROM patients WHERE user_id = ?', [user.id]);
    if (rows.length > 0) {
      return { patientId: rows[0].id, hospitalId: rows[0].hospital_id };
    }
  }
  return { patientId: null, hospitalId: user.hospitalId || user.hospital_id || null };
}

/**
 * POST /api/payments/create-consultation-order
 * Initiates Razorpay online order for consultation fee billing.
 * Amount is derived exclusively from server database record.
 */
export async function createConsultationOrder(req, res) {
  try {
    const pool = getDbPool();
    const { billId, appointmentId } = req.body;

    if (!billId && !appointmentId) {
      return res.status(400).json({ success: false, message: 'billId or appointmentId is required' });
    }

    const { patientId, hospitalId } = await resolvePatientId(pool, req.user);

    let resolvedBillId = billId;
    if (!resolvedBillId && appointmentId) {
      const [cbFind] = await pool.query('SELECT id FROM consultation_bills WHERE appointment_id = ?', [appointmentId]);
      if (cbFind.length === 0) {
        return res.status(404).json({ success: false, message: 'No consultation bill found for this appointment' });
      }
      resolvedBillId = cbFind[0].id;
    }

    // Fetch trusted consultation bill record
    const [billRows] = await pool.query(
      `SELECT cb.*, p.first_name AS patient_first_name, p.last_name AS patient_last_name,
              p.email AS patient_email, p.phone AS patient_phone
       FROM consultation_bills cb
       JOIN patients p ON cb.patient_id = p.id
       WHERE cb.id = ?`,
      [resolvedBillId]
    );

    if (billRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Consultation bill not found' });
    }

    const bill = billRows[0];

    // Hospital tenant isolation
    if (hospitalId && bill.hospital_id !== hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, message: 'Access denied: Tenant hospital mismatch' });
    }

    // Patient ownership verification
    if (req.user.role === 'PATIENT' && patientId && bill.patient_id !== patientId) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only pay your own bills' });
    }

    // Already paid check
    if (bill.payment_status === 'COMPLETED') {
      return res.status(400).json({ success: false, message: 'Consultation bill is already paid' });
    }

    const amount = Number(bill.total_amount);
    if (amount <= 0) {
      return res.status(400).json({ success: false, message: 'Consultation fee amount must be greater than zero' });
    }

    const orderResult = await createRazorpayOrder(pool, {
      hospitalId: bill.hospital_id,
      patientId: bill.patient_id,
      billType: 'CONSULTATION',
      billId: bill.id,
      amount,
      receipt: `CBILL_${bill.bill_number}`.slice(0, 40),
      notes: {
        bill_number: bill.bill_number,
        appointment_id: String(bill.appointment_id),
      },
    });

    // Update bill with razorpay_order_id
    await pool.query(
      'UPDATE consultation_bills SET razorpay_order_id = ? WHERE id = ?',
      [orderResult.orderId, bill.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Razorpay order created successfully',
      data: {
        orderId: orderResult.orderId,
        amount: orderResult.amount, // in paise for checkout
        amountInRupees: orderResult.amountInRupees,
        currency: orderResult.currency,
        keyId: orderResult.keyId,
        billId: bill.id,
        billNumber: bill.bill_number,
        patientName: `${bill.patient_first_name} ${bill.patient_last_name}`.trim(),
        patientEmail: bill.patient_email,
        patientPhone: bill.patient_phone,
      },
    });
  } catch (error) {
    console.error('[Create Consultation Order Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create payment order',
    });
  }
}

/**
 * POST /api/payments/create-pharmacy-order
 * Initiates Razorpay online order for pharmacy bill payment.
 * Amount is derived exclusively from server database record.
 */
export async function createPharmacyOrder(req, res) {
  try {
    const pool = getDbPool();
    const { billId } = req.body;

    if (!billId) {
      return res.status(400).json({ success: false, message: 'billId is required' });
    }

    const { patientId, hospitalId } = await resolvePatientId(pool, req.user);

    // Fetch trusted pharmacy bill record
    const [billRows] = await pool.query(
      `SELECT pb.*, p.first_name AS patient_first_name, p.last_name AS patient_last_name,
              p.email AS patient_email, p.phone AS patient_phone
       FROM pharmacy_bills pb
       JOIN patients p ON pb.patient_id = p.id
       WHERE pb.id = ?`,
      [billId]
    );

    if (billRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pharmacy bill not found' });
    }

    const bill = billRows[0];

    // Hospital tenant isolation
    if (hospitalId && bill.hospital_id !== hospitalId && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, message: 'Access denied: Tenant hospital mismatch' });
    }

    // Patient ownership verification
    if (req.user.role === 'PATIENT' && patientId && bill.patient_id !== patientId) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only pay your own pharmacy bills' });
    }

    // Already paid check
    if (bill.payment_status === 'COMPLETED') {
      return res.status(400).json({ success: false, message: 'Pharmacy bill is already paid' });
    }

    const amount = Number(bill.net_amount);
    if (amount <= 0) {
      return res.status(400).json({ success: false, message: 'Pharmacy bill amount must be greater than zero' });
    }

    const orderResult = await createRazorpayOrder(pool, {
      hospitalId: bill.hospital_id,
      patientId: bill.patient_id,
      billType: 'PHARMACY',
      billId: bill.id,
      amount,
      receipt: `PBILL_${bill.bill_number}`.slice(0, 40),
      notes: {
        bill_number: bill.bill_number,
        prescription_id: String(bill.prescription_id || ''),
      },
    });

    // Update bill with razorpay_order_id
    await pool.query(
      'UPDATE pharmacy_bills SET razorpay_order_id = ? WHERE id = ?',
      [orderResult.orderId, bill.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Razorpay pharmacy order created successfully',
      data: {
        orderId: orderResult.orderId,
        amount: orderResult.amount, // in paise for checkout
        amountInRupees: orderResult.amountInRupees,
        currency: orderResult.currency,
        keyId: orderResult.keyId,
        billId: bill.id,
        billNumber: bill.bill_number,
        patientName: `${bill.patient_first_name} ${bill.patient_last_name}`.trim(),
        patientEmail: bill.patient_email,
        patientPhone: bill.patient_phone,
      },
    });
  } catch (error) {
    console.error('[Create Pharmacy Order Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create pharmacy payment order',
    });
  }
}

/**
 * POST /api/payments/verify
 * Cryptographically verifies Razorpay payment signature on backend
 * and atomically updates bill and transaction statuses.
 */
export async function verifyPayment(req, res) {
  try {
    const pool = getDbPool();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing required parameters: razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
      });
    }

    // 1. Verify cryptographic signature
    const isValid = verifyPaymentSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!isValid) {
      await recordFailedPayment(pool, {
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        failureReason: 'Invalid cryptographic payment signature',
      });
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: Invalid payment signature.',
      });
    }

    // 2. Atomically record success and transition bill
    const result = await recordSuccessfulPayment(pool, {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      receivedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Payment verified and recorded successfully',
      data: result,
    });
  } catch (error) {
    console.error('[Verify Payment Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Payment verification processing failed',
    });
  }
}

/**
 * POST /api/payments/cancel
 * Records user cancellation of a Razorpay checkout session without marking bill as paid.
 */
export async function cancelPayment(req, res) {
  try {
    const pool = getDbPool();
    const { razorpay_order_id, reason } = req.body;

    if (!razorpay_order_id) {
      return res.status(400).json({ success: false, message: 'razorpay_order_id is required' });
    }

    await recordCancelledPayment(pool, {
      razorpayOrderId: razorpay_order_id,
      reason: reason || 'Payment cancelled by user',
    });

    return res.status(200).json({
      success: true,
      message: 'Payment session marked as cancelled',
    });
  } catch (error) {
    console.error('[Cancel Payment Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to cancel payment session',
    });
  }
}

/**
 * POST /api/payments/webhook
 * Handles asynchronous server-to-server webhook events from Razorpay.
 * Uses raw request body signature validation and event idempotency.
 */
export async function handleWebhook(req, res) {
  try {
    const pool = getDbPool();
    const signature = req.headers['x-razorpay-signature'];
    const eventId = req.headers['x-razorpay-event-id'] || req.body?.id;

    if (!signature) {
      return res.status(400).json({ success: false, message: 'Missing x-razorpay-signature header' });
    }

    // Use rawBody buffer captured by express.json({ verify: ... })
    const rawBody = req.rawBody;
    if (!rawBody) {
      return res.status(400).json({ success: false, message: 'Raw request body not available for signature verification' });
    }

    const isValid = verifyWebhookSignature({ rawBody, signature });
    if (!isValid) {
      console.warn('[Webhook Warning] Rejected webhook with invalid signature');
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }

    const event = req.body.event;
    const payload = req.body.payload;

    console.log(`[Razorpay Webhook] Received event: ${event} (Event ID: ${eventId})`);

    if (event === 'payment.captured' || event === 'order.paid') {
      const payment = payload.payment?.entity;
      const orderId = payment?.order_id || payload.order?.entity?.id;
      const paymentId = payment?.id;

      if (orderId && paymentId) {
        await recordSuccessfulPayment(pool, {
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
          webhookEventId: eventId,
        });
      }
    } else if (event === 'payment.failed') {
      const payment = payload.payment?.entity;
      const orderId = payment?.order_id;
      const paymentId = payment?.id;
      const failureReason = payment?.error_description || 'Payment failed';

      if (orderId) {
        await recordFailedPayment(pool, {
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          failureReason,
          webhookEventId: eventId,
        });
      }
    }

    // Acknowledge Razorpay webhook with 200 OK
    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('[Razorpay Webhook Error]:', error);
    // Return 200 to prevent Razorpay from repeatedly retrying fatal errors
    return res.status(200).json({ status: 'error_logged', message: error.message });
  }
}

/**
 * GET /api/payments/order/:orderId
 * Retrieves transaction and verification status for an order.
 */
export async function getTransactionStatus(req, res) {
  try {
    const pool = getDbPool();
    const { orderId } = req.params;

    const [rows] = await pool.query(
      `SELECT pt.id, pt.hospital_id, pt.patient_id, pt.bill_type, pt.bill_id,
              pt.razorpay_order_id, pt.razorpay_payment_id, pt.amount, pt.currency,
              pt.status, pt.verification_status, pt.created_at, pt.updated_at
       FROM payment_transactions pt
       WHERE pt.razorpay_order_id = ?`,
      [orderId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    return res.status(200).json({
      success: true,
      data: rows[0],
    });
  } catch (error) {
    console.error('[Get Transaction Status Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
