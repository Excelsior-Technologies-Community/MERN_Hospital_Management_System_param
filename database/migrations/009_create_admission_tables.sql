-- ============================================================================
-- Migration 009: Patient Admission and IPD Management
-- Module I: Patient Admission / IPD
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes inpatient admissions, bed assignments, daily doctor
--              rounds, clinical observations, and discharge summaries.
-- ============================================================================

-- 1. Patient Admissions Table
CREATE TABLE IF NOT EXISTS patient_admissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    admitting_doctor_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    admission_number VARCHAR(50) NOT NULL,
    admission_date DATETIME NOT NULL,
    admission_type ENUM('EMERGENCY', 'PLANNED') NOT NULL DEFAULT 'PLANNED',
    current_ward_id INT NOT NULL,
    current_bed_id INT NOT NULL,
    provisional_diagnosis TEXT NOT NULL,
    status ENUM('ADMITTED', 'DISCHARGED', 'TRANSFERRED', 'DECEASED') NOT NULL DEFAULT 'ADMITTED',
    discharge_date DATETIME NULL,
    discharge_summary TEXT NULL,
    discharge_doctor_id INT NULL,
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_adm_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_adm_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_adm_doctor FOREIGN KEY (admitting_doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_adm_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_adm_ward FOREIGN KEY (current_ward_id) REFERENCES hospital_wards(id) ON DELETE RESTRICT,
    CONSTRAINT fk_adm_bed FOREIGN KEY (current_bed_id) REFERENCES beds(id) ON DELETE RESTRICT,
    CONSTRAINT fk_adm_disch_doc FOREIGN KEY (discharge_doctor_id) REFERENCES doctor_profiles(id) ON DELETE SET NULL,
    CONSTRAINT fk_adm_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_hosp_admission_number UNIQUE (hospital_id, admission_number),
    INDEX idx_adm_status (hospital_id, status),
    INDEX idx_adm_patient (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Link Foreign Key from Bed Assignments to Patient Admissions
ALTER TABLE bed_assignments
    ADD CONSTRAINT fk_bedassign_admission
    FOREIGN KEY (admission_id) REFERENCES patient_admissions(id) ON DELETE CASCADE;

-- 3. Link Foreign Key from Prescriptions to Patient Admissions
ALTER TABLE prescriptions
    ADD CONSTRAINT fk_rx_admission
    FOREIGN KEY (admission_id) REFERENCES patient_admissions(id) ON DELETE SET NULL;

-- 4. Doctor Daily Rounds Table
CREATE TABLE IF NOT EXISTS doctor_daily_rounds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    admission_id INT NOT NULL,
    doctor_id INT NOT NULL,
    round_type ENUM(
        'MORNING_ROUND',
        'EVENING_VISIT',
        'EMERGENCY_REVIEW',
        'SPECIALIST_REVIEW',
        'OTHER'
    ) NOT NULL DEFAULT 'MORNING_ROUND',
    round_date_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    clinical_observations TEXT NOT NULL,
    treatment_plan TEXT NULL,
    vitals_summary VARCHAR(255) NULL,
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_round_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_round_admission FOREIGN KEY (admission_id) REFERENCES patient_admissions(id) ON DELETE CASCADE,
    CONSTRAINT fk_round_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    INDEX idx_round_admission (admission_id, round_date_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

