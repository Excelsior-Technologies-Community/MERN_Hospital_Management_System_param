-- ============================================================================
-- Migration 007: Ward and Bed Management
-- Module G: Ward and Bed Management
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes hospital wards, beds, and occupancy tracking.
--              Enforces the rule that a bed belongs to a hospital, department, and ward.
-- ============================================================================

-- 1. Hospital Wards Table
CREATE TABLE IF NOT EXISTS hospital_wards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    ward_type ENUM('GENERAL', 'SEMI_PRIVATE', 'PRIVATE', 'ICU', 'CCU', 'NICU', 'EMERGENCY') NOT NULL DEFAULT 'GENERAL',
    floor_number VARCHAR(20) NULL,
    total_beds INT NOT NULL DEFAULT 0,
    status ENUM('ACTIVE', 'INACTIVE', 'MAINTENANCE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ward_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_ward_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT uq_hospital_ward_name UNIQUE (hospital_id, name),
    INDEX idx_ward_status (hospital_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Beds Table
CREATE TABLE IF NOT EXISTS beds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    ward_id INT NOT NULL,
    bed_number VARCHAR(50) NOT NULL,
    daily_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    status ENUM('AVAILABLE', 'OCCUPIED', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bed_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_bed_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bed_ward FOREIGN KEY (ward_id) REFERENCES hospital_wards(id) ON DELETE CASCADE,
    CONSTRAINT uq_ward_bed_number UNIQUE (ward_id, bed_number),
    INDEX idx_bed_availability (hospital_id, ward_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bed Occupancy & Assignment History
CREATE TABLE IF NOT EXISTS bed_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    bed_id INT NOT NULL,
    patient_id INT NOT NULL,
    admission_id INT NULL, -- Linked to IPD patient admission once created in Migration 009
    assigned_from DATETIME NOT NULL,
    assigned_to DATETIME NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE, -- Active occupancy indicator
    notes TEXT NULL,
    assigned_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bedassign_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_bedassign_bed FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bedassign_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bedassign_user FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_bedassign_active (bed_id, is_active),
    INDEX idx_bedassign_patient (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

