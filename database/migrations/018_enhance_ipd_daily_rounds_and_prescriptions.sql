-- ============================================================================
-- Migration 018: Enhance IPD Daily Rounds and Inpatient Prescriptions
-- Module: Task 16 — IPD Daily Consultation & Inpatient Prescriptions
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds mandatory clinical vitals, patient condition, clinical description,
--              patient link, and timestamps to doctor_daily_rounds.
--              Extends prescriptions table with daily_round_id and prescription_type.
-- ============================================================================

-- 1. Enhance doctor_daily_rounds Table
ALTER TABLE doctor_daily_rounds
    ADD COLUMN patient_id INT NOT NULL AFTER admission_id,
    ADD COLUMN blood_pressure VARCHAR(20) NOT NULL AFTER round_date_time,
    ADD COLUMN temperature_f DECIMAL(4, 1) NOT NULL AFTER blood_pressure,
    ADD COLUMN spo2_percentage INT NOT NULL AFTER temperature_f,
    ADD COLUMN heart_rate INT NOT NULL AFTER spo2_percentage,
    ADD COLUMN patient_condition ENUM(
        'Stable',
        'Critical',
        'Improving',
        'Ready for Discharge'
    ) NOT NULL DEFAULT 'Stable' AFTER heart_rate,
    ADD COLUMN clinical_description TEXT NOT NULL AFTER patient_condition,
    MODIFY COLUMN clinical_observations TEXT NULL,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

-- 2. Add Foreign Key and Indexes to doctor_daily_rounds
ALTER TABLE doctor_daily_rounds
    ADD CONSTRAINT fk_round_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    ADD INDEX idx_round_patient (patient_id),
    ADD INDEX idx_round_doctor_date (doctor_id, round_date_time),
    ADD INDEX idx_round_hosp_date (hospital_id, round_date_time);

-- 3. Enhance prescriptions Table for Inpatient Round Association
ALTER TABLE prescriptions
    ADD COLUMN daily_round_id INT NULL AFTER consultation_id,
    ADD COLUMN prescription_type ENUM('OPD', 'IPD') NOT NULL DEFAULT 'OPD' AFTER admission_id,
    ADD CONSTRAINT fk_rx_daily_round FOREIGN KEY (daily_round_id) REFERENCES doctor_daily_rounds(id) ON DELETE SET NULL,
    ADD INDEX idx_rx_daily_round (daily_round_id),
    ADD INDEX idx_rx_admission (admission_id),
    ADD INDEX idx_rx_type (prescription_type);
