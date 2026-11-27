
-- ============================================================================
-- Migration 010: Consultation Billing Management
-- Module J: Consultation Billing
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes outpatient consultation bills, fee tracking,
--              payment methods (CASH, UPI/GPay), and payment lifecycle.
-- ============================================================================

-- 1. Consultation Bills Table
CREATE TABLE IF NOT EXISTS consultation_bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    appointment_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    bill_number VARCHAR(50) NOT NULL,
    bill_date DATE NOT NULL,
    consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    payment_method ENUM('CASH', 'UPI_GPAY') NOT NULL DEFAULT 'CASH',
    payment_status ENUM('PENDING', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    transaction_reference VARCHAR(100) NULL,
    paid_at DATETIME NULL,
    billed_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bill_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_bill_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill_biller FOREIGN KEY (billed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_hosp_consultation_bill_no UNIQUE (hospital_id, bill_number),
    CONSTRAINT uq_appointment_consultation_bill UNIQUE (appointment_id),
    INDEX idx_bill_payment_status (hospital_id, payment_status),
    INDEX idx_bill_date (hospital_id, bill_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

