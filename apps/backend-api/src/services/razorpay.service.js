import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { logActivity } from '../utils/audit.util.js';
import {
  triggerConsultationPaymentEmail,
  triggerPharmacyPurchaseEmail,
} from './email/email.service.js';

let razorpayInstance = null;

/**
 * Returns a configured Razorpay SDK client singleton.
 */
export function getRazorpayClient() {
  if (!razorpayInstance) {
    if (!env.RAZORPAY.KEY_ID || !env.RAZORPAY.KEY_SECRET) {
      throw new Error('Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.');
    }
    razorpayInstance = new Razorpay({
      key_id: env.RAZORPAY.KEY_ID,
      key_secret: env.RAZORPAY.KEY_SECRET,
    });
  }
  return razorpayInstance;
}

/**
 * Creates a server-verified Razorpay order and records the transaction in database.
 * The amount is ALWAYS calculated server-side from trusted database records.
 */
export async function createRazorpayOrder(pool, {
  hospitalId,
  patientId,
  billType,
  billId,
  amount,
  currency = 'INR',
  receipt,
  notes = {},
}) {
  const client = getRazorpayClient();
  const numericAmount = Number(amount);
  const amountInPaise = Math.round(numericAmount * 100);

  if (isNaN(amountInPaise) || amountInPaise <= 0) {
    throw new Error('Payment amount must be a positive number');
  }

  const orderOptions = {
    amount: amountInPaise,
    currency,
    receipt: String(receipt || `hms_${billType.toLowerCase()}_${billId}`).slice(0, 40),
    notes: {
      hospital_id: String(hospitalId),
      patient_id: String(patientId),
      bill_type: billType,
      bill_id: String(billId),
      ...notes,
    },
  };

  const rzpOrder = await client.orders.create(orderOptions);

  // Store transaction in payment_transactions table
  await pool.query(
    `INSERT INTO payment_transactions
     (hospital_id, patient_id, bill_type, bill_id, razorpay_order_id, amount, currency,
      payment_method, status, verification_status, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'RAZORPAY', 'CREATED', 'PENDING', ?)`,
    [
      hospitalId,
      patientId,
      billType,
      billId,
      rzpOrder.id,
      numericAmount,
      currency,
      JSON.stringify({ notes: orderOptions.notes, rzp_created_at: rzpOrder.created_at }),
    ]
  );

  return {
    orderId: rzpOrder.id,
    amount: rzpOrder.amount, // in paise for Razorpay Checkout
    amountInRupees: numericAmount,
    currency: rzpOrder.currency,
    keyId: env.RAZORPAY.KEY_ID,
    status: rzpOrder.status,
  };
}

/**
 * Server-side cryptographic signature verification for Razorpay checkout callbacks.
 * Uses HMAC-SHA256 with RAZORPAY_KEY_SECRET and constant-time buffer comparison.
 */
export function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }
  const secret = env.RAZORPAY.KEY_SECRET;
  if (!secret) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(razorpaySignature, 'utf8');

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Server-side cryptographic signature verification for Razorpay Webhooks.
 * Validates the raw request body with RAZORPAY_WEBHOOK_SECRET.
 */
export function verifyWebhookSignature({ rawBody, signature }) {
  if (!rawBody || !signature || !env.RAZORPAY.WEBHOOK_SECRET) {
    return false;
  }
  const expectedSignature = crypto
    .createHmac('sha256', env.RAZORPAY.WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Executes atomic payment recording and bill state transitions inside a MySQL transaction.
 * Idempotent: duplicate calls (e.g. from user callback AND webhook) are handled safely.
 */
export async function recordSuccessfulPayment(pool, {
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  webhookEventId = null,
  receivedBy = null,
}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Lock payment_transactions record
    const [txRows] = await conn.query(
      `SELECT * FROM payment_transactions WHERE razorpay_order_id = ? FOR UPDATE`,
      [razorpayOrderId]
    );

    if (txRows.length === 0) {
      throw new Error(`Payment transaction for order ${razorpayOrderId} not found.`);
    }

    const tx = txRows[0];

    // Idempotency: if already verified and captured, return success immediately
    if (tx.status === 'CAPTURED' && tx.verification_status === 'VERIFIED') {
      await conn.commit();
      return {
        success: true,
        isIdempotent: true,
        message: 'Payment already processed and recorded',
        transaction: tx,
      };
    }

    // 2. Update payment_transactions
    await conn.query(
      `UPDATE payment_transactions
       SET razorpay_payment_id = ?,
           razorpay_signature = COALESCE(?, razorpay_signature),
           status = 'CAPTURED',
           verification_status = 'VERIFIED',
           webhook_event_id = COALESCE(?, webhook_event_id),
           updated_at = NOW()
       WHERE id = ?`,
      [razorpayPaymentId, razorpaySignature || null, webhookEventId, tx.id]
    );

    // 3. Update the underlying bill based on bill_type
    if (tx.bill_type === 'CONSULTATION') {
      const [cbRows] = await conn.query(
        `SELECT * FROM consultation_bills WHERE id = ? FOR UPDATE`,
        [tx.bill_id]
      );

      if (cbRows.length > 0) {
        const bill = cbRows[0];
        if (bill.payment_status !== 'COMPLETED') {
          await conn.query(
            `UPDATE consultation_bills
             SET payment_status = 'COMPLETED',
                 payment_method = 'RAZORPAY',
                 transaction_reference = ?,
                 razorpay_order_id = ?,
                 razorpay_payment_id = ?,
                 paid_at = NOW(),
                 received_by = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [razorpayPaymentId, razorpayOrderId, razorpayPaymentId, receivedBy, bill.id]
          );

          // Synchronize appointment payment status if linked
          if (bill.appointment_id) {
            await conn.query(
              `UPDATE appointments
               SET updated_at = NOW()
               WHERE id = ?`,
              [bill.appointment_id]
            );
          }

          // Trigger email notification outside transaction (or after commit)
          setImmediate(() => {
            triggerConsultationPaymentEmail(pool, bill.id).catch(err =>
              console.error('[Email Notification Error]:', err.message)
            );
          });
        }
      }
    } else if (tx.bill_type === 'PHARMACY') {
      const [pbRows] = await conn.query(
        `SELECT * FROM pharmacy_bills WHERE id = ? FOR UPDATE`,
        [tx.bill_id]
      );

      if (pbRows.length > 0) {
        const bill = pbRows[0];
        if (bill.payment_status !== 'COMPLETED') {
          await conn.query(
            `UPDATE pharmacy_bills
             SET payment_status = 'COMPLETED',
                 payment_method = 'RAZORPAY',
                 razorpay_order_id = ?,
                 razorpay_payment_id = ?
             WHERE id = ?`,
            [razorpayOrderId, razorpayPaymentId, bill.id]
          );

          // Record payment in pharmacy_payments ledger
          await conn.query(
            `INSERT INTO pharmacy_payments
             (hospital_id, pharmacy_bill_id, amount_paid, payment_method, transaction_reference, paid_at, received_by)
             VALUES (?, ?, ?, 'RAZORPAY', ?, NOW(), ?)`,
            [tx.hospital_id, bill.id, bill.net_amount, razorpayPaymentId, receivedBy]
          );

          // Trigger pharmacy purchase email
          setImmediate(() => {
            triggerPharmacyPurchaseEmail(pool, bill.id).catch(err =>
              console.error('[Email Notification Error]:', err.message)
            );
          });
        }
      }
    }

    // 4. Audit Logging
    await logActivity(conn, {
      hospitalId: tx.hospital_id,
      userId: receivedBy,
      action: 'RECORD_ONLINE_PAYMENT',
      entityType: 'PAYMENT_TRANSACTION',
      entityId: tx.id,
      details: {
        billType: tx.bill_type,
        billId: tx.bill_id,
        amount: tx.amount,
        razorpayOrderId,
        razorpayPaymentId,
      },
    });

    await conn.commit();
    return {
      success: true,
      transactionId: tx.id,
      billType: tx.bill_type,
      billId: tx.bill_id,
      amount: tx.amount,
      status: 'CAPTURED',
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * Records failed payment attempt.
 * Preserves the bill in PENDING status so patient can retry.
 */
export async function recordFailedPayment(pool, {
  razorpayOrderId,
  razorpayPaymentId = null,
  failureReason = 'Payment failed or declined by bank',
  webhookEventId = null,
}) {
  try {
    await pool.query(
      `UPDATE payment_transactions
       SET razorpay_payment_id = COALESCE(?, razorpay_payment_id),
           status = 'FAILED',
           verification_status = 'FAILED',
           failure_reason = ?,
           webhook_event_id = COALESCE(?, webhook_event_id),
           updated_at = NOW()
       WHERE razorpay_order_id = ?`,
      [razorpayPaymentId, failureReason, webhookEventId, razorpayOrderId]
    );
    return { success: true, status: 'FAILED' };
  } catch (err) {
    console.error('[Record Failed Payment Error]:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Records cancelled payment attempt (e.g. user dismissed modal).
 * Preserves the bill in PENDING status.
 */
export async function recordCancelledPayment(pool, { razorpayOrderId, reason = 'Cancelled by user' }) {
  try {
    await pool.query(
      `UPDATE payment_transactions
       SET status = 'CANCELLED',
           failure_reason = ?,
           updated_at = NOW()
       WHERE razorpay_order_id = ? AND status = 'CREATED'`,
      [reason, razorpayOrderId]
    );
    return { success: true, status: 'CANCELLED' };
  } catch (err) {
    console.error('[Record Cancelled Payment Error]:', err.message);
    return { success: false, error: err.message };
  }
}
