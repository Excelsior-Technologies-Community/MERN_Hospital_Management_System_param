-- ============================================================================
-- Migration 016: Medicine Stock Transactions & Pharmacy Enhancements (Task 13)
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds dispensing tracking columns to pharmacy_bills and creates
--              medicine_stock_transactions for immutable stock audit history.
-- ============================================================================

-- 1. Enhance pharmacy_bills with dispensing metadata
ALTER TABLE pharmacy_bills
  ADD COLUMN dispensed_at DATETIME NULL AFTER payment_method,
  ADD COLUMN dispensed_by INT NULL AFTER dispensed_at,
  ADD CONSTRAINT fk_pharmbill_dispenser FOREIGN KEY (dispensed_by) REFERENCES users(id) ON DELETE SET NULL;

-- 2. Create medicine_stock_transactions table for stock audit trails
CREATE TABLE IF NOT EXISTS medicine_stock_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    medicine_id INT NOT NULL,
    inventory_id INT NOT NULL,
    transaction_type ENUM('INITIAL_STOCK', 'RESTOCK', 'DISPENSED', 'ADJUSTMENT', 'RETURN') NOT NULL,
    quantity_change INT NOT NULL,
    quantity_before INT NOT NULL,
    quantity_after INT NOT NULL,
    reference_type ENUM('PHARMACY_BILL', 'MANUAL_ENTRY', 'INVENTORY_RECEIPT') NULL,
    reference_id INT NULL,
    performed_by INT NULL,
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_stktrans_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_stktrans_med FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
    CONSTRAINT fk_stktrans_inv FOREIGN KEY (inventory_id) REFERENCES medicine_inventory(id) ON DELETE CASCADE,
    CONSTRAINT fk_stktrans_user FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_stktrans_hosp_med (hospital_id, medicine_id),
    INDEX idx_stktrans_type (hospital_id, transaction_type),
    INDEX idx_stktrans_created (hospital_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
