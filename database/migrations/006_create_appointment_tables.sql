-- ============================================================================
-- Migration 006: Appointment Management
-- Module F: Appointment Management
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes appointment lifecycle, token allocation, follow-ups,
--              reschedule audit history, and double-booking prevention.
-- ============================================================================

-- 1. Appointments Table
CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    token_number INT NOT NULL,
    status ENUM(
        'PENDING',
        'CONFIRMED',
        'IN_WAITING',
        'IN_PROGRESS',
        'COMPLETED',
        'REJECTED',
        'CANCELLED',
        'ADMITTED',
        'RESCHEDULED'
    ) NOT NULL DEFAULT 'PENDING',
    appointment_type ENUM('FIRST_VISIT', 'FOLLOW_UP', 'EMERGENCY') NOT NULL DEFAULT 'FIRST_VISIT',
    parent_appointment_id INT NULL, -- Follow-up reference linking to initial consultation
    reason_for_visit TEXT NULL,
    cancellation_reason TEXT NULL,
    cancelled_by INT NULL,
    cancelled_at DATETIME NULL,
    booked_via ENUM('ONLINE_PORTAL', 'WALK_IN_RECEPTION') NOT NULL DEFAULT 'WALK_IN_RECEPTION',
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_app_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
    CONSTRAINT fk_app_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_app_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_app_parent FOREIGN KEY (parent_appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    CONSTRAINT fk_app_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_app_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    -- Prevent duplicate tokens for same doctor on the same date
    CONSTRAINT uq_doctor_date_token UNIQUE (doctor_id, appointment_date, token_number),
    INDEX idx_app_hosp_date (hospital_id, appointment_date),
    INDEX idx_app_doc_schedule (doctor_id, appointment_date, appointment_time),
    INDEX idx_app_patient (patient_id),
    INDEX idx_app_status (hospital_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Appointment Rescheduling History
CREATE TABLE IF NOT EXISTS appointment_reschedule_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    hospital_id INT NOT NULL,
    previous_date DATE NOT NULL,
    previous_time TIME NOT NULL,
    new_date DATE NOT NULL,
    new_time TIME NOT NULL,
    rescheduled_by INT NULL,
    reason TEXT NULL,
    rescheduled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resched_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    CONSTRAINT fk_resched_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_resched_user FOREIGN KEY (rescheduled_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_resched_app (appointment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

