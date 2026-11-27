-- ============================================================================
-- Migration 022: Razorpay Payments & Online Billing (Task 22)
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Creates payment_transactions table for unified Razorpay order/payment
--              tracking, audit logging, and webhook idempotency. Expands payment_method
--              enums and adds Razorpay order references to consultation_bills and
--              pharmacy_bills.
-- ============================================================================

-- 1. Create payment_transactions table
CREATE TABLE IF NOT EXISTS payment_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    bill_type ENUM('CONSULTATION', 'PHARMACY') NOT NULL,
    bill_id INT NOT NULL,
    razorpay_order_id VARCHAR(100) NOT NULL,
    razorpay_payment_id VARCHAR(100) NULL,
    razorpay_signature VARCHAR(255) NULL,
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_method VARCHAR(50) NOT NULL DEFAULT 'RAZORPAY',
    status ENUM('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'CREATED',
    verification_status ENUM('PENDING', 'VERIFIED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    failure_reason TEXT NULL,
    webhook_event_id VARCHAR(100) NULL,
    idempotency_key VARCHAR(120) NULL,
    metadata_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_pt_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_pt_pat FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    UNIQUE KEY uq_pt_order_id (razorpay_order_id),
    UNIQUE KEY uq_pt_payment_id (razorpay_payment_id),
    UNIQUE KEY uq_pt_idempotency (idempotency_key),
    INDEX idx_pt_hosp_created (hospital_id, created_at),
    INDEX idx_pt_pat_created (patient_id, created_at),
    INDEX idx_pt_bill (bill_type, bill_id),
    INDEX idx_pt_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Expand payment_method on consultation_bills to support RAZORPAY
ALTER TABLE consultation_bills
  MODIFY COLUMN payment_method ENUM('CASH', 'UPI_GPAY', 'RAZORPAY') NOT NULL DEFAULT 'CASH';

-- 3. Add Razorpay order and payment references to consultation_bills
ALTER TABLE consultation_bills
  ADD COLUMN razorpay_order_id VARCHAR(100) NULL,
  ADD COLUMN razorpay_payment_id VARCHAR(100) NULL;

-- 4. Expand payment_method on pharmacy_bills to support RAZORPAY
ALTER TABLE pharmacy_bills
  MODIFY COLUMN payment_method ENUM('CASH', 'UPI_GPAY', 'CARD', 'RAZORPAY', 'OTHER') NOT NULL DEFAULT 'CASH';

-- 5. Add Razorpay order and payment references to pharmacy_bills
ALTER TABLE pharmacy_bills
  ADD COLUMN razorpay_order_id VARCHAR(100) NULL,
  ADD COLUMN razorpay_payment_id VARCHAR(100) NULL;

-- 6. Expand payment_method on pharmacy_payments to support RAZORPAY
ALTER TABLE pharmacy_payments
  MODIFY COLUMN payment_method ENUM('CASH', 'UPI_GPAY', 'CARD', 'RAZORPAY', 'OTHER') NOT NULL DEFAULT 'CASH';
