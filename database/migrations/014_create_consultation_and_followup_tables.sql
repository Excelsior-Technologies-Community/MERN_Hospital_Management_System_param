-- ============================================================================
-- Migration 014: Daily Consultation, E-Prescription & Follow-up Management
-- Module L: Daily OPD Consultation
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes outpatient doctor consultation records, clinical observations,
--              links to e-prescriptions, and follow-up appointment tracking.
-- ============================================================================

-- 1. Outpatient Consultations Table
CREATE TABLE IF NOT EXISTS consultations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    appointment_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    visit_date_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    blood_pressure VARCHAR(20) NOT NULL,
    blood_pressure_systolic INT NULL,
    blood_pressure_diastolic INT NULL,
    temperature_f DECIMAL(4, 1) NOT NULL,
    spo2_percentage INT NOT NULL,
    heart_rate INT NOT NULL,
    clinical_description TEXT NOT NULL,
    patient_condition ENUM(
        'Stable',
        'Critical',
        'Improving',
        'Ready for Discharge'
    ) NOT NULL DEFAULT 'Stable',
    status ENUM('DRAFT', 'COMPLETED') NOT NULL DEFAULT 'COMPLETED',
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_consult_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_consult_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    CONSTRAINT fk_consult_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_consult_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT uq_consultation_appointment UNIQUE (appointment_id),
    INDEX idx_consult_hosp_patient (hospital_id, patient_id),
    INDEX idx_consult_hosp_doctor (hospital_id, doctor_id),
    INDEX idx_consult_visit (visit_date_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Follow-Ups Table
CREATE TABLE IF NOT EXISTS follow_ups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    consultation_id INT NULL,
    original_appointment_id INT NOT NULL,
    follow_up_appointment_id INT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    follow_up_date DATE NOT NULL,
    follow_up_time TIME NULL,
    notes TEXT NULL,
    status ENUM('SCHEDULED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_followup_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_followup_consult FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE SET NULL,
    CONSTRAINT fk_followup_orig_app FOREIGN KEY (original_appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    CONSTRAINT fk_followup_new_app FOREIGN KEY (follow_up_appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    CONSTRAINT fk_followup_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_followup_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    INDEX idx_followup_patient (patient_id, follow_up_date),
    INDEX idx_followup_doctor (doctor_id, follow_up_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Extend Prescriptions Table with Consultation Link
ALTER TABLE prescriptions
    ADD COLUMN consultation_id INT NULL AFTER appointment_id,
    ADD CONSTRAINT fk_rx_consultation FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE SET NULL;

-- 4. Extend Prescription Items with Meal Timing
ALTER TABLE prescription_items
    ADD COLUMN meal_timing ENUM('BEFORE_MEAL', 'AFTER_MEAL', 'WITH_MEAL', 'ANYTIME') NULL AFTER total_quantity;
