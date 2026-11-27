-- ============================================================================
-- Migration 021: Pharmacy Transactions, Refunds & Enhancements (Task 19)
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds REFUNDED status to pharmacy_bills, creates pharmacy_refunds
--              table for tracking medicine refund records, and optimizes indexes
--              for pharmacy transaction history and dashboard queries.
-- ============================================================================

-- 1. Support REFUNDED payment status on pharmacy_bills
ALTER TABLE pharmacy_bills
  MODIFY COLUMN payment_status ENUM('PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'PENDING';

-- 2. Create pharmacy_refunds table for refund tracking
CREATE TABLE IF NOT EXISTS pharmacy_refunds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    pharmacy_bill_id INT NOT NULL,
    pharmacy_bill_item_id INT NULL,
    patient_id INT NOT NULL,
    medicine_id INT NOT NULL,
    quantity INT NOT NULL,
    refund_amount DECIMAL(10, 2) NOT NULL,
    reason TEXT NULL,
    refund_status ENUM('PENDING', 'APPROVED', 'REJECTED', 'PROCESSED') NOT NULL DEFAULT 'PROCESSED',
    refunded_by INT NULL,
    refunded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pharmref_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmref_bill FOREIGN KEY (pharmacy_bill_id) REFERENCES pharmacy_bills(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmref_item FOREIGN KEY (pharmacy_bill_item_id) REFERENCES pharmacy_bill_items(id) ON DELETE SET NULL,
    CONSTRAINT fk_pharmref_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pharmref_med FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pharmref_user FOREIGN KEY (refunded_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_pharmref_hosp (hospital_id, refunded_at),
    INDEX idx_pharmref_patient (patient_id, refunded_at),
    INDEX idx_pharmref_bill (pharmacy_bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Optimization indexes on pharmacy_bills and pharmacy_bill_items
SET @exist_idx_search = (
    SELECT COUNT(*) FROM information_schema.statistics 
    WHERE table_schema = DATABASE() AND table_name = 'pharmacy_bills' AND index_name = 'idx_pharmbill_search'
);
SET @sql_search = IF(@exist_idx_search = 0, 'ALTER TABLE pharmacy_bills ADD INDEX idx_pharmbill_search (hospital_id, bill_number, bill_date)', 'SELECT 1');
PREPARE stmt FROM @sql_search;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exist_idx_disp = (
    SELECT COUNT(*) FROM information_schema.statistics 
    WHERE table_schema = DATABASE() AND table_name = 'pharmacy_bills' AND index_name = 'idx_pharmbill_dispensed'
);
SET @sql_disp = IF(@exist_idx_disp = 0, 'ALTER TABLE pharmacy_bills ADD INDEX idx_pharmbill_dispensed (hospital_id, dispensed_at)', 'SELECT 1');
PREPARE stmt FROM @sql_disp;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
