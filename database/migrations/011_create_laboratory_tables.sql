-- ============================================================================
-- Migration 011: Laboratory and Investigation Management
-- Module K: Laboratory / Investigation
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes hospital laboratory test catalog, patient test orders,
--              sample tracking, and diagnostic test reports with verification.
-- ============================================================================

-- 1. Hospital Laboratory Tests (Customized test catalog per hospital)
CREATE TABLE IF NOT EXISTS hospital_lab_tests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    master_test_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    test_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_hosptest_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_hosptest_master FOREIGN KEY (master_test_id) REFERENCES global_lab_tests(id) ON DELETE RESTRICT,
    CONSTRAINT fk_hosptest_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT uq_hosp_master_test UNIQUE (hospital_id, master_test_id),
    INDEX idx_hosptest_avail (hospital_id, is_available)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Patient Laboratory Test Orders
CREATE TABLE IF NOT EXISTS patient_lab_tests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_id INT NULL,
    admission_id INT NULL,
    hospital_lab_test_id INT NOT NULL,
    order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    test_status ENUM(
        'ORDERED',
        'SAMPLE_COLLECTED',
        'PROCESSING',
        'COMPLETED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'ORDERED',
    payment_status ENUM('PENDING', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    payment_method ENUM('CASH', 'UPI_GPAY', 'CARD') NOT NULL DEFAULT 'CASH',
    amount_charged DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ptest_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_ptest_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_ptest_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_ptest_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    CONSTRAINT fk_ptest_adm FOREIGN KEY (admission_id) REFERENCES patient_admissions(id) ON DELETE SET NULL,
    CONSTRAINT fk_ptest_test FOREIGN KEY (hospital_lab_test_id) REFERENCES hospital_lab_tests(id) ON DELETE RESTRICT,
    INDEX idx_ptest_status (hospital_id, test_status),
    INDEX idx_ptest_patient (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Laboratory Reports
CREATE TABLE IF NOT EXISTS lab_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_lab_test_id INT NOT NULL,
    hospital_id INT NOT NULL,
    technician_id INT NULL, -- Staff who conducted sample analysis
    pathologist_doctor_id INT NULL, -- Doctor who signed off on results
    sample_collected_at DATETIME NULL,
    result_date DATETIME NULL,
    test_results_json JSON NULL,
    conclusion TEXT NULL,
    report_file_url VARCHAR(255) NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_report_ptest FOREIGN KEY (patient_lab_test_id) REFERENCES patient_lab_tests(id) ON DELETE CASCADE,
    CONSTRAINT fk_report_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_report_tech FOREIGN KEY (technician_id) REFERENCES hospital_staff_profiles(id) ON DELETE SET NULL,
    CONSTRAINT fk_report_pathologist FOREIGN KEY (pathologist_doctor_id) REFERENCES doctor_profiles(id) ON DELETE SET NULL,
    INDEX idx_report_test (patient_lab_test_id),
    INDEX idx_report_verified (hospital_id, is_verified)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

