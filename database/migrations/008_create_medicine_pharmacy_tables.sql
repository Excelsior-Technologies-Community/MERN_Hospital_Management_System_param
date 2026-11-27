-- ============================================================================
-- Migration 008: Medicine and Pharmacy Management
-- Module H: Medicine and Pharmacy
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes medicine master, inventory batches with expiry tracking,
--              electronic prescriptions, separate pharmacy bills, and payments.
--              Enforces stock constraints (non-negative stock) and SKU uniqueness.
-- ============================================================================

-- 1. Hospital Medicine Categories
CREATE TABLE IF NOT EXISTS hospital_medicine_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    global_category_id INT NULL,
    category_name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_medcat_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_medcat_global FOREIGN KEY (global_category_id) REFERENCES global_medicine_categories(id) ON DELETE SET NULL,
    CONSTRAINT uq_hosp_med_cat UNIQUE (hospital_id, category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Medicines Master
CREATE TABLE IF NOT EXISTS medicines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    category_id INT NOT NULL,
    sku VARCHAR(100) NOT NULL, -- Rule: Medicine SKU uniqueness within hospital
    brand_name VARCHAR(200) NOT NULL,
    generic_name VARCHAR(200) NOT NULL,
    strength VARCHAR(50) NOT NULL,
    dosage_form VARCHAR(50) NOT NULL, -- e.g. Tablet, Syrup, Injection, Capsule, Ointment
    manufacturer VARCHAR(150) NULL,
    reorder_level INT NOT NULL DEFAULT 10,
    is_active BOOLEAN NOT NULL DEFAULT TRUE, -- Rule: Inactive medicines cannot be selected
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_med_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_med_cat FOREIGN KEY (category_id) REFERENCES hospital_medicine_categories(id) ON DELETE RESTRICT,
    CONSTRAINT uq_hosp_medicine_sku UNIQUE (hospital_id, sku),
    INDEX idx_med_active (hospital_id, is_active),
    INDEX idx_med_names (hospital_id, brand_name, generic_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Medicine Inventory Batches
CREATE TABLE IF NOT EXISTS medicine_inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    medicine_id INT NOT NULL,
    batch_number VARCHAR(100) NOT NULL,
    expiry_date DATE NOT NULL, -- Rule: Prevent expired medicines from being dispensed
    purchase_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    quantity_in_stock INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_inv_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_inv_medicine FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT,
    CONSTRAINT uq_med_batch UNIQUE (medicine_id, batch_number),
    -- Rule: Stock validation preventing negative inventory
    CONSTRAINT chk_stock_non_negative CHECK (quantity_in_stock >= 0),
    INDEX idx_inv_expiry (hospital_id, expiry_date),
    INDEX idx_inv_stock (medicine_id, quantity_in_stock)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Prescriptions Table (Decoupled from pharmacy billing and stock deduction)
CREATE TABLE IF NOT EXISTS prescriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_id INT NULL,
    admission_id INT NULL, -- Deferred IPD reference
    diagnosis TEXT NULL,
    clinical_notes TEXT NULL,
    prescription_date DATE NOT NULL,
    status ENUM('ACTIVE', 'DISPENSED', 'PARTIALLY_DISPENSED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_rx_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_rx_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_rx_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_rx_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    INDEX idx_rx_patient (patient_id, prescription_date),
    INDEX idx_rx_status (hospital_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Prescription Items
CREATE TABLE IF NOT EXISTS prescription_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prescription_id INT NOT NULL,
    medicine_id INT NOT NULL,
    dosage VARCHAR(100) NOT NULL,
    frequency VARCHAR(100) NOT NULL,
    duration_days INT NOT NULL DEFAULT 5,
    total_quantity INT NOT NULL,
    instructions VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rxitem_rx FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE,
    CONSTRAINT fk_rxitem_med FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT,
    INDEX idx_rxitem_rx (prescription_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Pharmacy Bills Table
CREATE TABLE IF NOT EXISTS pharmacy_bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    prescription_id INT NULL,
    bill_number VARCHAR(50) NOT NULL,
    bill_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    net_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('PENDING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    payment_method ENUM('CASH', 'UPI_GPAY', 'CARD', 'OTHER') NOT NULL DEFAULT 'CASH',
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pharmbill_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmbill_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pharmbill_rx FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE SET NULL,
    CONSTRAINT fk_pharmbill_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_hospital_pharmacy_bill_no UNIQUE (hospital_id, bill_number),
    INDEX idx_pharmbill_status (hospital_id, payment_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Pharmacy Bill Items (Maps dispensed quantity directly to inventory batch)
CREATE TABLE IF NOT EXISTS pharmacy_bill_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pharmacy_bill_id INT NOT NULL,
    medicine_id INT NOT NULL,
    inventory_id INT NOT NULL, -- Specific batch from which units were deducted
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pharmitem_bill FOREIGN KEY (pharmacy_bill_id) REFERENCES pharmacy_bills(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmitem_med FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pharmitem_inv FOREIGN KEY (inventory_id) REFERENCES medicine_inventory(id) ON DELETE RESTRICT,
    INDEX idx_pharmitem_bill (pharmacy_bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Pharmacy Payments Table
CREATE TABLE IF NOT EXISTS pharmacy_payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    pharmacy_bill_id INT NOT NULL,
    amount_paid DECIMAL(10, 2) NOT NULL,
    payment_method ENUM('CASH', 'UPI_GPAY', 'CARD', 'OTHER') NOT NULL DEFAULT 'CASH',
    transaction_reference VARCHAR(100) NULL,
    paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    received_by INT NULL,
    CONSTRAINT fk_pharmpay_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmpay_bill FOREIGN KEY (pharmacy_bill_id) REFERENCES pharmacy_bills(id) ON DELETE CASCADE,
    CONSTRAINT fk_pharmpay_receiver FOREIGN KEY (received_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_pharmpay_bill (pharmacy_bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

