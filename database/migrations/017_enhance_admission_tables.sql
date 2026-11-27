-- ============================================================================
-- Migration 017: Enhance Patient Admission Tables
-- Module: Task 14 — IPD Admission Management
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds appointment and consultation links to patient_admissions,
--              adds admission_reason, and makes ward/bed nullable to support
--              both pre-allocated and post-allocated inpatient admissions.
-- ============================================================================

-- 1. Add appointment_id, consultation_id, and admission_reason columns
ALTER TABLE patient_admissions
    ADD COLUMN appointment_id INT NULL AFTER hospital_department_id,
    ADD COLUMN consultation_id INT NULL AFTER appointment_id,
    ADD COLUMN admission_reason TEXT NULL AFTER admission_type;

-- 2. Add foreign keys for appointment and consultation links
ALTER TABLE patient_admissions
    ADD CONSTRAINT fk_adm_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_adm_consult FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE SET NULL;

-- 3. Make current_ward_id and current_bed_id nullable to allow admissions before bed allocation
-- Drop existing foreign keys on current_ward_id and current_bed_id
ALTER TABLE patient_admissions
    DROP FOREIGN KEY fk_adm_ward,
    DROP FOREIGN KEY fk_adm_bed;

-- Alter columns to NULL
ALTER TABLE patient_admissions
    MODIFY COLUMN current_ward_id INT NULL,
    MODIFY COLUMN current_bed_id INT NULL;

-- Re-add foreign keys with ON DELETE SET NULL
ALTER TABLE patient_admissions
    ADD CONSTRAINT fk_adm_ward FOREIGN KEY (current_ward_id) REFERENCES hospital_wards(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_adm_bed FOREIGN KEY (current_bed_id) REFERENCES beds(id) ON DELETE SET NULL;

-- 4. Add indices for high-performance lookup
ALTER TABLE patient_admissions
    ADD INDEX idx_adm_app (appointment_id),
    ADD INDEX idx_adm_consult (consultation_id),
    ADD INDEX idx_adm_hosp_date (hospital_id, admission_date);
