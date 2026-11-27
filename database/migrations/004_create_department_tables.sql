-- ============================================================================
-- Migration 004: Hospital Department, Doctor, and Staff Management
-- Module D: Hospital Department Management
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes hospital-level departments linked to Global Department
--              Master, along with Doctor profiles, schedules, and Staff profiles.
-- ============================================================================

-- 1. Hospital Departments (Selected from Global Department Master)
CREATE TABLE IF NOT EXISTS hospital_departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    global_department_id INT NOT NULL,
    custom_name VARCHAR(150) NULL,
    description TEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_hosp_dept_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_hosp_dept_global FOREIGN KEY (global_department_id) REFERENCES global_departments(id),
    CONSTRAINT fk_hosp_dept_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_hospital_global_dept UNIQUE (hospital_id, global_department_id),
    INDEX idx_hosp_dept_active (hospital_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Hospital Designations
CREATE TABLE IF NOT EXISTS hospital_designations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    global_designation_id INT NULL,
    title VARCHAR(150) NOT NULL,
    description VARCHAR(255) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hosp_desig_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_hosp_desig_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE CASCADE,
    CONSTRAINT fk_hosp_desig_global FOREIGN KEY (global_designation_id) REFERENCES global_designations(id) ON DELETE SET NULL,
    INDEX idx_hosp_desig_dept (hospital_department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Doctor Profiles
CREATE TABLE IF NOT EXISTS doctor_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    hospital_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    designation_id INT NULL,
    medical_license_number VARCHAR(100) NOT NULL, -- Rule: Doctor medical license must be unique
    specialization VARCHAR(150) NOT NULL,
    qualification VARCHAR(200) NOT NULL,
    experience_years INT NOT NULL DEFAULT 0,
    consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    bio TEXT NULL,
    status ENUM('AVAILABLE', 'ON_LEAVE', 'BUSY', 'INACTIVE') NOT NULL DEFAULT 'AVAILABLE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_doc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_doc_desig FOREIGN KEY (designation_id) REFERENCES hospital_designations(id) ON DELETE SET NULL,
    CONSTRAINT uq_doc_user UNIQUE (user_id),
    CONSTRAINT uq_doc_medical_license UNIQUE (medical_license_number),
    INDEX idx_doc_hosp_status (hospital_id, status),
    INDEX idx_doc_dept (hospital_department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Doctor Schedules
CREATE TABLE IF NOT EXISTS doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    hospital_id INT NOT NULL,
    day_of_week ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    slot_duration_minutes INT NOT NULL DEFAULT 15,
    max_patients INT NOT NULL DEFAULT 30,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_doc_sched_doctor FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_sched_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT uq_doc_sched_slot UNIQUE (doctor_id, day_of_week, start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Hospital Staff Profiles
CREATE TABLE IF NOT EXISTS hospital_staff_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    hospital_id INT NOT NULL,
    hospital_department_id INT NOT NULL,
    designation_id INT NULL,
    staff_type ENUM('RECEPTIONIST', 'PHARMACIST', 'LAB_TECHNICIAN', 'NURSE', 'ACCOUNTANT', 'OTHER') NOT NULL,
    employee_code VARCHAR(50) NOT NULL,
    phone VARCHAR(30) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_staff_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_staff_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_staff_dept FOREIGN KEY (hospital_department_id) REFERENCES hospital_departments(id) ON DELETE RESTRICT,
    CONSTRAINT fk_staff_desig FOREIGN KEY (designation_id) REFERENCES hospital_designations(id) ON DELETE SET NULL,
    CONSTRAINT uq_staff_user UNIQUE (user_id),
    CONSTRAINT uq_hosp_emp_code UNIQUE (hospital_id, employee_code),
    INDEX idx_staff_type (hospital_id, staff_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

